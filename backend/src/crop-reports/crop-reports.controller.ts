import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  Delete,
  Param,
  ParseIntPipe,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { CropReportsService } from './crop-reports.service.js';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';

@Controller('crop-reports')
export class CropReportsController {
  constructor(private readonly cropReportsService: CropReportsService) {}
  @Post('analyze-photo')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_request, file, callback) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

        if (!allowedTypes.includes(file.mimetype)) {
          callback(
            new BadRequestException('Upload a JPEG, PNG, or WebP photo.'),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  analyzePhoto(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Choose a plant photo first.');
    }

    return this.cropReportsService.analyzePhoto(file);
  }

  @Post()
  create(
    @Body()
    body: {
      crop?: unknown;
      symptoms?: unknown;
      location?: unknown;
      ward?: unknown;
      possibleCause?: unknown;
    },
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }

    const requiredFields = ['crop', 'symptoms', 'location', 'ward'] as const;
    const invalidFields = requiredFields.filter((field) => {
      const value = body[field];
      return (
        typeof value !== 'string' ||
        value.trim().length === 0 ||
        value.trim().length > 500
      );
    });

    if (invalidFields.length > 0) {
      throw new BadRequestException(
        `${invalidFields.join(', ')} must be non-empty strings no longer than 500 characters.`,
      );
    }

    if (
      body.possibleCause !== undefined &&
      (typeof body.possibleCause !== 'string' ||
        body.possibleCause.trim().length > 500)
    ) {
      throw new BadRequestException(
        'possibleCause must be a string no longer than 500 characters.',
      );
    }

    return this.cropReportsService.create({
      crop: (body.crop as string).trim(),
      symptoms: (body.symptoms as string).trim(),
      location: (body.location as string).trim(),
      ward: (body.ward as string).trim(),
      ...(typeof body.possibleCause === 'string'
        ? { possibleCause: body.possibleCause.trim() }
        : {}),
    });
  }
  @Get('alerts')
  findAlerts(@Query('ward') ward?: string) {
    return this.cropReportsService.findAlerts(ward);
  }
  @Get()
  findAll(@Query('ward') ward?: string) {
    return this.cropReportsService.findAll(ward);
  }
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.cropReportsService.remove(id);
  }
}
