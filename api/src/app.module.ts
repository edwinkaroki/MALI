import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CropReportsModule } from './crop-reports/crop-reports.module.js';
import { MaliDataModule } from './mali-data/mali-data.module.js';

@Module({
  imports: [CropReportsModule, MaliDataModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
