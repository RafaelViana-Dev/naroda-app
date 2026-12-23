import { Module } from '@nestjs/common';
import { CatalogController } from './catalog/catalog.controller';
import { CatalogService } from './catalog/catalog.service';
import { HealthController } from './health/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { RoomStoreService } from './rooms/room-store.service';
import { RoomsController } from './rooms/rooms.controller';
import { RoomsGateway } from './rooms/rooms.gateway';

@Module({
  controllers: [HealthController, CatalogController, RoomsController],
  providers: [PrismaService, CatalogService, RoomStoreService, RoomsGateway],
})
export class AppModule {}
