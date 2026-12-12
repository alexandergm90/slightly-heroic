import { create } from 'zustand';
import { HOME } from './world';

/**
 * The town camera, remembered for the session so leaving town and coming back lands where the
 * player left off. `recenter` is bumped by tapping the Town tab while already in town.
 */
interface TownCameraState {
  /** World point at the centre of the screen, and zoom (points per world unit); null = default. */
  saved: { x: number; y: number; zoom: number } | null;
  recenterTick: number;
  save: (x: number, y: number, zoom: number) => void;
  recenter: () => void;
}

export const useTownCamera = create<TownCameraState>((set) => ({
  saved: null,
  recenterTick: 0,
  save: (x, y, zoom) => set({ saved: { x, y, zoom } }),
  recenter: () => set((s) => ({ saved: null, recenterTick: s.recenterTick + 1 })),
}));

export { HOME };
