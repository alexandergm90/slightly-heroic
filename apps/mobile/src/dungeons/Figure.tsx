import { Canvas, useClock } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { ENEMIES, type EnemyKey } from '@slightly-heroic/game-data';
import { resetPuppet, usePuppetAnim } from '../combat/animations';
import { ArtContext, Puppet } from '../combat/Puppet';
import { encounterRig, RIGS } from '../combat/rigs';
import { useSharedPartImages } from '../game/partImages';

/** One figure in a lineup: who, where its feet are (px in the box), and how tall it's drawn. */
export interface FigureSpot {
  enemy: EnemyKey;
  name?: string;
  x: number;
  feet: number;
  /** Drawn height (before the enemy's own size, so a big boss stays bigger). */
  height: number;
}

/**
 * Enemies standing in a scene, drawn with their combat puppets (idling, facing left). They stand in
 * for illustrations until those are painted (docs/dungeon-art-prompt.md). Figures may overflow the
 * box: it crops them, like characters stepping into frame.
 */
export function Lineup({ spots, width, height, style }: { spots: FigureSpot[]; width: number; height: number; style?: ViewStyle }) {
  const { images, ready } = useSharedPartImages();
  const clock = useClock();
  if (!ready || !width) return null;
  return (
    <View pointerEvents="none" style={[{ width, height, overflow: 'hidden' }, style]}>
      <Canvas style={StyleSheet.absoluteFill}>
        <ArtContext.Provider value={images}>
          {spots.map((s, i) => (
            <Figure key={`${s.enemy}_${i}`} spot={s} clock={clock} />
          ))}
        </ArtContext.Provider>
      </Canvas>
    </View>
  );
}

function Figure({ spot, clock }: { spot: FigureSpot; clock: SharedValue<number> }) {
  const anim = usePuppetAnim();
  const def = ENEMIES[spot.enemy];
  const rig = RIGS[encounterRig(def.rig, spot.name)] ?? RIGS.goblin!;
  const size = (def as { size?: number }).size ?? 1;
  const scale = spot.height / (rig.height * rig.scale);
  useEffect(() => {
    resetPuppet(anim, spot.x, spot.feet);
  }, [anim, spot.x, spot.feet]);
  return <Puppet rig={rig} anim={anim} clock={clock} facing={-1} sceneScale={scale} size={size} />;
}

/** A single enemy figure (the boss on a dungeon card). */
export function EnemyFigure({
  enemy,
  width,
  height,
  figure,
  feet,
  x,
  style,
}: {
  enemy: EnemyKey;
  width: number;
  height: number;
  /** How tall the figure is drawn. */
  figure: number;
  feet: number;
  x: number;
  style?: ViewStyle;
}) {
  const size = (ENEMIES[enemy] as { size?: number }).size ?? 1;
  return <Lineup spots={[{ enemy, x, feet, height: figure / size }]} width={width} height={height} style={style} />;
}
