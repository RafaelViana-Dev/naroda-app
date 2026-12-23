import { Controller, Get, Inject } from '@nestjs/common';
import { CatalogBootstrapResponse } from '@naroda/shared';
import { CatalogService } from './catalog.service';

@Controller('catalog')
export class CatalogController {
  constructor(@Inject(CatalogService) private readonly catalogService: CatalogService) {}

  @Get('version')
  getVersion(): Promise<{ contentVersion: string }> {
    return this.catalogService.getVersion();
  }

  @Get('bootstrap')
  getBootstrap(): Promise<CatalogBootstrapResponse> {
    return this.catalogService.getBootstrap();
  }
}
