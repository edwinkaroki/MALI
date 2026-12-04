import { Module } from '@nestjs/common';
import { MaliDataController } from './mali-data.controller.js';
import { MaliDataService } from './mali-data.service.js';

@Module({
  controllers: [MaliDataController],
  providers: [MaliDataService],
})
export class MaliDataModule {}
