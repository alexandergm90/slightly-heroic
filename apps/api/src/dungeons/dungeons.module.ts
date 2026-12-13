import { Module } from '@nestjs/common';
import { InventoryService } from '../equipment/inventory.service.js';
import { DungeonsController } from './dungeons.controller.js';
import { DungeonsService } from './dungeons.service.js';

@Module({
  controllers: [DungeonsController],
  providers: [DungeonsService, InventoryService],
})
export class DungeonsModule {}
