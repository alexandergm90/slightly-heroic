import type { TavernDto } from '@slightly-heroic/shared';

/**
 * Web stand-in for notify.native.ts: the browser gets no arrival notifications (the Quests badge
 * covers an open tab), and expo-notifications isn't loaded there at all.
 */
export async function askForArrivalNotices(): Promise<boolean> {
  return false;
}

export async function syncArrivalNotice(_t: TavernDto, _offsetMs: number): Promise<void> {}

export function useArrivalNoticeTaps() {}
