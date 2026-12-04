import { InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockCreate = vi.fn();
const mockAll = vi.fn();
const mockWhere = vi.fn();
const mockGenerateContent = vi.fn();

vi.mock('../prisma/db.js', () => ({
  db: {
    orm: {
      public: {
        CropReport: {
          create: mockCreate,
          all: mockAll,
          where: mockWhere,
        },
      },
    },
  },
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: mockGenerateContent,
    };
  },
  Type: {
    OBJECT: 'OBJECT',
    STRING: 'STRING',
  },
}));

const { CropReportsService } = await import('./crop-reports.service.js');

describe('CropReportsService', () => {
  let service: InstanceType<typeof CropReportsService>;
  const originalGeminiKey = process.env['GEMINI_API_KEY'];

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CropReportsService();
  });

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env['GEMINI_API_KEY'];
    } else {
      process.env['GEMINI_API_KEY'] = originalGeminiKey;
    }
  });

  describe('create', () => {
    it('applies preliminary advisory cause rules for matching crop and symptoms', async () => {
      mockCreate.mockImplementation(async (payload: unknown) => payload);

      const potato = await service.create({
        crop: 'Irish Potato',
        symptoms: 'Dark spots spreading on lower leaves',
        location: 'Limuru',
        ward: 'Bibirioni',
        possibleCause: 'User guess',
      });
      expect(potato.possibleCause).toContain('potato blight');

      const maize = await service.create({
        crop: 'Maize',
        symptoms: 'Windowpane and shot holes in whorl',
        location: 'Njoro',
        ward: 'Njoro',
      });
      expect(maize.possibleCause).toContain('fall armyworm');

      const coffee = await service.create({
        crop: 'Coffee',
        symptoms: 'Dark sunken patches on green berries',
        location: 'Kiambu',
        ward: 'Ndumberi',
      });
      expect(coffee.possibleCause).toContain('coffee berry disease');
    });

    it('preserves caller-supplied possibleCause when no rule matches', async () => {
      mockCreate.mockImplementation(async (payload: unknown) => payload);

      const result = await service.create({
        crop: 'Tomato',
        symptoms: 'Curled yellow top leaves',
        location: 'Ruiru',
        ward: 'Biashara',
        possibleCause: 'Possible viral curl',
      });

      expect(result.possibleCause).toBe('Possible viral curl');
    });
  });

  describe('findAlerts', () => {
    it('clusters reports from the last 7 days by crop + ward and triggers only when count >= 3', async () => {
      const now = Date.now();
      const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();

      mockAll.mockResolvedValue([
        // 3 recent Maize reports in Ruiru with the same cause -> alert
        {
          id: 1,
          crop: 'Maize',
          ward: 'Ruiru',
          possibleCause: 'Possible fall armyworm',
          createdAt: daysAgo(3),
        },
        {
          id: 2,
          crop: 'maize',
          ward: 'ruiru',
          possibleCause: 'possible fall armyworm',
          createdAt: daysAgo(1),
        },
        {
          id: 3,
          crop: 'Maize',
          ward: 'Ruiru',
          possibleCause: 'Possible fall armyworm',
          createdAt: daysAgo(2),
        },
        // 1 older report (> 7 days) in another cluster with 2 recent reports -> should NOT reach threshold 3
        {
          id: 4,
          crop: 'Potato',
          ward: 'Limuru',
          possibleCause: 'Blight',
          createdAt: daysAgo(10),
        },
        {
          id: 5,
          crop: 'Potato',
          ward: 'Limuru',
          possibleCause: 'Blight',
          createdAt: daysAgo(2),
        },
        {
          id: 6,
          crop: 'Potato',
          ward: 'Limuru',
          possibleCause: 'Blight',
          createdAt: daysAgo(1),
        },
      ]);

      const alerts = await service.findAlerts();
      expect(alerts).toHaveLength(1);
      expect(alerts[0]).toMatchObject({
        crop: 'Maize',
        ward: 'Ruiru',
        count: 3,
        possibleCause: 'Possible fall armyworm',
        lastReportedAt: daysAgo(1),
      });
    });

    it('returns null possibleCause when clustered reports disagree or omit a cause, and filters by ward', async () => {
      const recent = new Date(Date.now() - 3600_000).toISOString();
      mockAll.mockResolvedValue([
        { id: 1, crop: 'Tomato', ward: 'Njoro', possibleCause: 'Blight', createdAt: recent },
        { id: 2, crop: 'Tomato', ward: 'Njoro', possibleCause: 'Wilt', createdAt: recent },
        { id: 3, crop: 'Tomato', ward: 'Njoro', possibleCause: 'Blight', createdAt: recent },
        { id: 4, crop: 'Kale', ward: 'Ruiru', possibleCause: 'Aphids', createdAt: recent },
        { id: 5, crop: 'Kale', ward: 'Ruiru', possibleCause: 'Aphids', createdAt: recent },
        { id: 6, crop: 'Kale', ward: 'Ruiru', possibleCause: 'Aphids', createdAt: recent },
      ]);

      const njoroAlerts = await service.findAlerts('  njoro ');
      expect(njoroAlerts).toHaveLength(1);
      expect(njoroAlerts[0].crop).toBe('Tomato');
      expect(njoroAlerts[0].possibleCause).toBeNull();
    });
  });

  describe('analyzePhoto', () => {
    const fakeFile = {
      mimetype: 'image/jpeg',
      buffer: Buffer.from('fake-jpeg-bytes'),
    } as Express.Multer.File;

    it('throws when GEMINI_API_KEY is not configured', async () => {
      delete process.env['GEMINI_API_KEY'];

      await expect(service.analyzePhoto(fakeFile)).rejects.toThrow(
        'Gemini API key is not configured.',
      );
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });

    it('parses structured crop draft JSON from Gemini', async () => {
      process.env['GEMINI_API_KEY'] = 'test-key';
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify({
          crop: 'Maize',
          symptoms: 'Small holes across young leaves',
          possibleCause: 'Possible caterpillar feeding',
        }),
      });

      const draft = await service.analyzePhoto(fakeFile);
      expect(draft).toEqual({
        crop: 'Maize',
        symptoms: 'Small holes across young leaves',
        possibleCause: 'Possible caterpillar feeding',
      });
    });

    it('throws InternalServerErrorException on malformed or incomplete AI JSON', async () => {
      process.env['GEMINI_API_KEY'] = 'test-key';
      mockGenerateContent.mockResolvedValue({
        text: '{"crop":"Maize"}',
      });

      await expect(service.analyzePhoto(fakeFile)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  describe('remove', () => {
    it('throws NotFoundException when report id does not exist', async () => {
      mockWhere.mockReturnValue({ delete: vi.fn().mockResolvedValue(null) });

      await expect(service.remove(999)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns confirmation when a report is deleted', async () => {
      mockWhere.mockReturnValue({ delete: vi.fn().mockResolvedValue({ id: 42 }) });

      await expect(service.remove(42)).resolves.toEqual({
        message: 'Crop report deleted.',
        id: 42,
      });
    });
  });
});
