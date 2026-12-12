/**
 * Types shared by the mobile app and the API (request/response shapes, enums).
 * Keep this free of runtime dependencies.
 */

export interface CharacterStatsDto {
  name: string;
  maxHp: number;
  damageMin: number;
  damageMax: number;
  attackIntervalMs: number;
}

export interface CharacterDto {
  id: string;
  accountId: string;
  name: string;
  template: string;
  level: number;
  xp: number;
  gold: number;
  createdAt: string | Date;
  updatedAt: string | Date;
  stats: CharacterStatsDto;
}

export * from './names.js';
export * from './heroes.js';
