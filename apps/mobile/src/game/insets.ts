import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Height of the top HUD and the bottom tab bar, not counting the safe areas. */
export const HUD_H = 78;
export const NAV_H = 82;

export function useGameWidth() {
  const { width, height } = useWindowDimensions();
  return Math.min(width, Math.round(height * 0.56));
}

/** The floating town chat button: distance from the left edge, size, and gap above the tab bar. */
export const CHAT = { left: 10, size: 50, gap: 10 };

/** Space the HUD and tab bar take on this device: lay page content out between them. */
export function useGameInsets() {
  const s = useSafeAreaInsets();
  return { top: s.top + HUD_H, bottom: Math.max(s.bottom, 6) + NAV_H, safeTop: s.top, safeBottom: Math.max(s.bottom, 6) };
}
