import { Module } from '@nestjs/common';
import { CropReportsController } from './crop-reports.controller.js';
import { CropReportsService } from './crop-reports.service.js';

@Module({
  controllers: [CropReportsController],
  providers: [CropReportsService],
})
export class CropReportsModule {}
