import { Module } from '@nestjs/common';
import { EquipmentController } from './equipment.controller.js';
import { InventoryService } from './inventory.service.js';

@Module({
  controllers: [EquipmentController],
  providers: [InventoryService],
})
export class EquipmentModule {}
