import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { MaliDataService } from './mali-data.service.js';

@Controller('api')
export class MaliDataController {
  constructor(private readonly maliDataService: MaliDataService) {}

  @Get('health')
  health() {
    return { ok: true };
  }

  @Get('data')
  async findAll(@Res({ passthrough: true }) response: Response) {
    const data = await this.maliDataService.findAll();
    response.setHeader('ETag', this.maliDataService.etagFor(data));
    return data;
  }

  @Put('data')
  async replace(
    @Body() data: unknown,
    @Headers('if-match') expectedEtag: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const etag = await this.maliDataService.replace(data, expectedEtag);
    response.setHeader('ETag', etag);
    return { ok: true };
  }

  @Post('reset')
  async reset(@Res({ passthrough: true }) response: Response) {
    const result = await this.maliDataService.reset();
    response.setHeader('ETag', result.etag);
    return result.data;
  }
}
