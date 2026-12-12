import { Module } from '@nestjs/common';
import { BattlesService } from './battles.service.js';
import { EquipmentController } from './equipment.controller.js';
import { InventoryService } from './inventory.service.js';

@Module({
  controllers: [EquipmentController],
  providers: [InventoryService, BattlesService],
})
export class EquipmentModule {}
