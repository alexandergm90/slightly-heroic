import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { LOCATIONS, TEMPLATE_BY_ID } from '@slightly-heroic/game-data';
import type { TavernDto } from '@slightly-heroic/shared';

/**
 * "Your hero has arrived": a local notification at the adventure's arrival time, for when the
 * player is elsewhere. One per hero (heroes travel independently), replaced on every Tavern answer
 * and cancelled once there's nothing to arrive at. Phones only: notify.ts is the web stand-in.
 */
const KIND = 'tavern-arrival';
const CHANNEL = 'adventures';
const idFor = (heroId: string) => `${KIND}:${heroId}`;

// While the game is open the Quests badge says it already: no banner, no sound.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let channelReady: Promise<unknown> | null = null;
function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Adventures', importance: AndroidImportance.DEFAULT });
  return channelReady;
}

/** Ask once, when it makes sense (the first adventure). Later calls only report the answer. */
export async function askForArrivalNotices(): Promise<boolean> {
  try {
    const now = await Notifications.getPermissionsAsync();
    if (now.granted || !now.canAskAgain) return now.granted;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Match the scheduled notice to this Tavern answer. `offsetMs` is server time minus phone time, so
 * the notice fires when the server says the hero arrives, even on a phone with a wrong clock.
 */
export async function syncArrivalNotice(t: TavernDto, offsetMs: number): Promise<void> {
  const id = idFor(t.hero.id);
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
    const a = t.active;
    if (!a || a.arrived) return;
    const at = Date.parse(a.arrivesAt) - offsetMs;
    // Too close to bother: the badge will be there before the notification.
    if (at - Date.now() < 5_000) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await ensureChannel();
    const template = TEMPLATE_BY_ID[a.templateId];
    const place = LOCATIONS[template?.location ?? '']?.name ?? 'the destination';
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title: `${t.hero.name} has arrived`,
        body: `${place}. ${template?.title ?? 'The adventure'} is waiting. So is trouble.`,
        data: { kind: KIND, heroId: t.hero.id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  } catch (err) {
    // A missing notice is not worth bothering the player about.
    console.warn('Arrival notice', err);
  }
}

/** Tapping the notice (also when it launched the app) opens the Tipsy Hen. */
export function useArrivalNoticeTaps() {
  useEffect(() => {
      const open = (r: Notifications.NotificationResponse | null) => {
      if ((r?.notification.request.content.data as { kind?: string } | undefined)?.kind === KIND) router.navigate('/quests');
    };
    void Notifications.getLastNotificationResponseAsync().then(open);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}
