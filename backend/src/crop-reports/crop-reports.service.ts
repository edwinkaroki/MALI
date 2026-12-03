import {
  Injectable,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { db } from '../prisma/db.js';
import { GoogleGenAI, Type } from '@google/genai';
import type { Express } from 'express';
function suggestCause(crop: string, symptoms: string): string | null {
  const cropName = crop.toLowerCase();
  const signs = symptoms.toLowerCase();

  if (
    cropName.includes('potato') &&
    (signs.includes('dark spots') || signs.includes('brown spots'))
  ) {
    return 'Possible potato blight; ask an agricultural extension officer to confirm.';
  }

  if (
    cropName.includes('maize') &&
    (signs.includes('shot holes') || signs.includes('chewed leaves'))
  ) {
    return 'Possible fall armyworm damage; inspect plants and seek local agricultural advice.';
  }
  if (
    cropName.includes('coffee') &&
    (signs.includes('dark sunken patches') ||
      signs.includes('dark sunken spots') ||
      signs.includes('black shrivelled berries') ||
      signs.includes('brown blotches on flowers'))
  ) {
    return 'Possible coffee berry disease; ask an agricultural extension officer to confirm.';
  }
  return null;
}
//handles business logic
@Injectable()
export class CropReportsService {
  async analyzePhoto(file: Express.Multer.File) {
    const apiKey = process.env['GEMINI_API_KEY'];

    if (!apiKey) {
      throw new InternalServerErrorException(
        'Gemini API key is not configured.',
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Look at this plant photo and draft a crop report.
Describe only visible symptoms. Suggest a possible crop issue only when there is enough visual evidence.
Do not claim certainty or recommend pesticides. If the crop or issue is unclear, say so.
Return crop, symptoms, and possibleCause as short strings. The farmer will review your draft.`,
            },
            {
              inlineData: {
                mimeType: file.mimetype,
                data: file.buffer.toString('base64'),
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            crop: { type: Type.STRING },
            symptoms: { type: Type.STRING },
            possibleCause: { type: Type.STRING },
          },
          required: ['crop', 'symptoms', 'possibleCause'],
        },
      },
    });

    try {
      const draft = JSON.parse(response.text ?? '');

      if (
        typeof draft.crop !== 'string' ||
        typeof draft.symptoms !== 'string' ||
        typeof draft.possibleCause !== 'string'
      ) {
        throw new Error('Unexpected response format');
      }

      return draft;
    } catch {
      throw new InternalServerErrorException(
        'Could not read the photo suggestion. Please enter the report manually.',
      );
    }
  }
  async create(data: {
    crop: string;
    symptoms: string;
    location: string;
    ward: string;
    possibleCause?: string;
  }) {
    //Match the reported crop and symptoms to preliminary advisory rule.
    const possibleCause = suggestCause(data.crop, data.symptoms);

    return db.orm.public.CropReport.create({
      ...data,
      possibleCause: possibleCause ?? data.possibleCause,
    });
  }

  async findAll(ward?: string) {
    if (ward) {
      return db.orm.public.CropReport.where({ ward }).all();
    }

    return db.orm.public.CropReport.all();
  }
  async findAlerts(ward?: string) {
    const reports = await db.orm.public.CropReport.all();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const wardFilter = ward?.trim().toLocaleLowerCase();

    const recentReports = reports.filter(
      (report) =>
        new Date(report.createdAt) >= sevenDaysAgo &&
        (!wardFilter || report.ward.trim().toLocaleLowerCase() === wardFilter),
    );

    const groups = new Map<
      string,
      {
        crop: string;
        ward: string;
        count: number;
        possibleCauses: Map<string, { label: string; count: number }>;
        lastReportedAt: Date;
      }
    >();

    for (const report of recentReports) {
      const key = `${report.crop.toLowerCase()}|${report.ward.toLowerCase()}`;
      const group = groups.get(key);
      const reportDate = new Date(report.createdAt);

      if (group) {
        group.count += 1;
        if (reportDate > group.lastReportedAt) group.lastReportedAt = reportDate;
      } else {
        groups.set(key, {
          crop: report.crop,
          ward: report.ward,
          count: 1,
          possibleCauses: new Map(),
          lastReportedAt: reportDate,
        });
      }

      const possibleCause = report.possibleCause?.trim();
      if (possibleCause) {
        const causeCounts = groups.get(key)!.possibleCauses;
        const causeKey = possibleCause.toLocaleLowerCase();
        const existing = causeCounts.get(causeKey);
        causeCounts.set(causeKey, {
          label: existing?.label ?? possibleCause,
          count: (existing?.count ?? 0) + 1,
        });
      }
    }

    return [...groups.values()]
      .filter((group) => group.count >= 3)
      .map(({ possibleCauses, lastReportedAt, ...group }) => {
        const causes = [...possibleCauses.values()];
        const sharedCause =
          causes.length === 1 && causes[0].count === group.count
            ? causes[0].label
            : null;
        return {
          ...group,
          possibleCause: sharedCause,
          lastReportedAt: lastReportedAt.toISOString(),
        };
      });
  }
  async remove(id: number) {
    const deleted = await db.orm.public.CropReport.where({ id }).delete();

    if (!deleted) {
      throw new NotFoundException(`Crop report ${id} was not found.`);
    }

    return { message: 'Crop report deleted.', id: deleted.id };
  }
}
