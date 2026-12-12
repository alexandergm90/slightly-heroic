import { Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GameChrome } from '../../game/GameChrome';
import { useGameInsets, useGameWidth } from '../../game/insets';
import { PartImagesProvider } from '../../game/partImages';
import { LevelUpPopup } from '../../gear/LevelUp';
import { useHero } from '../../stores/heroStore';
import { TownMap } from '../../town/TownMap';

const PAGE_BG = '#1a0f0a';

/**
 * Everything in town shares the HUD and the tab bar. On a wide window the game stays phone-shaped
 * in the middle, like the intro and the tavern.
 *
 * The town map is mounted once, behind the page stack, and kept for the whole visit: the Town tab
 * is a transparent page over it, every other page covers it and pauses it. So switching back to
 * town never reloads its art or re-records the scene.
 */
export default function GameLayout() {
  const colW = useGameWidth();
  const { top, bottom } = useGameInsets();
  const path = usePathname();
  const inTown = path === '/town';
  const status = useHero((s) => s.status);
  const load = useHero((s) => s.load);
  useEffect(() => {
    if (status === 'idle') void load();
  }, [load, status]);
  return (
    <PartImagesProvider>
      <View style={styles.root}>
        <View style={[styles.column, { width: colW }]}>
          <TownMap topInset={top} bottomInset={bottom} active={inTown} />
          {/*
            In town the page stack is hidden outright and lets touches through to the map, so the map
            never depends on the Town screen being see-through (a screen background, which native
            stacks and navigation themes may paint, would otherwise cover it).
          */}
          <View style={[StyleSheet.absoluteFill, inTown && styles.hidden]} pointerEvents={inTown ? 'none' : 'box-none'}>
            <Stack screenOptions={{ headerShown: false, animation: 'fade', animationDuration: 160, contentStyle: { backgroundColor: PAGE_BG } }}>
              {/* The map is already there underneath: show it at once. Transparent so a page leaving
                  town fades in over the map rather than over a plain background. */}
              <Stack.Screen name="town" options={{ animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
              <Stack.Screen name="building/[id]" options={{ animationDuration: 220 }} />
            </Stack>
          </View>
          <GameChrome />
          <LevelUpPopup />
        </View>
      </View>
    </PartImagesProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#120b08', alignItems: 'center' },
  column: { flex: 1, overflow: 'hidden' },
  hidden: { opacity: 0 },
});
