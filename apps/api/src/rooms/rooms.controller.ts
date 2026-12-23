import { Controller, Get, Inject, Param } from '@nestjs/common';
import { RoomPreviewResponse } from '@naroda/shared';
import { RoomStoreService } from './room-store.service';

@Controller('rooms')
export class RoomsController {
  constructor(@Inject(RoomStoreService) private readonly roomStore: RoomStoreService) {}

  @Get(':code/preview')
  getPreview(@Param('code') code: string): RoomPreviewResponse {
    return this.roomStore.getPreview(code.toUpperCase());
  }
}
