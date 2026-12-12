import { Module } from '@nestjs/common';
import { InventoryService } from '../equipment/inventory.service.js';
import { TavernController } from './tavern.controller.js';
import { TavernService } from './tavern.service.js';

@Module({
  controllers: [TavernController],
  providers: [TavernService, InventoryService],
})
export class TavernModule {}
