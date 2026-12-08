import { create } from 'zustand';
import { DEV_HERO } from '@slightly-heroic/game-data';

/**
 * Local stand-in for the development character until the client talks to the
 * API (the API seeds the same character for the dev test account).
 */
interface DevCharacterState {
  name: string;
  level: number;
  gold: number;
}

export const useDevCharacter = create<DevCharacterState>(() => ({
  name: DEV_HERO.name,
  level: 1,
  gold: 3,
}));
