import { Canvas, useClock } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { ENEMIES, type EnemyKey } from '@slightly-heroic/game-data';
import { resetPuppet, usePuppetAnim } from '../combat/animations';
import { ArtContext, Puppet } from '../combat/Puppet';
import { enemyRig } from '../combat/humanoids';
import { encounterRig } from '../combat/rigs';
import { useSharedPartImages, type PartImages } from '../game/partImages';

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
  const rig = enemyRig(encounterRig(def.rig, spot.name));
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

/**
 * An enemy's face, drawn from its combat puppet: the portrait until a painted one exists
 * (docs/darkwood-spec.md §10). Centred on the eyes, so wolves and bandits frame alike.
 */
export function EnemyFace({ rig, size, art }: { rig: string; size: number; art?: PartImages | null }) {
  const shared = useSharedPartImages();
  // The fight screen decodes its own art (it sits outside the game layout's shared set).
  const images = art ?? shared.images;
  const ready = !!art || shared.ready;
  const clock = useClock();
  if (!ready) return <View style={{ width: size, height: size }} />;
  return (
    <View pointerEvents="none" style={{ width: size, height: size, overflow: 'hidden' }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <ArtContext.Provider value={images}>
          <Face rigKey={rig} size={size} clock={clock} />
        </ArtContext.Provider>
      </Canvas>
    </View>
  );
}

function Face({ rigKey, size, clock }: { rigKey: string; size: number; clock: SharedValue<number> }) {
  const anim = usePuppetAnim();
  const rig = enemyRig(rigKey);
  // The head is about a third of a figure: draw it so the head fills most of the frame.
  const scale = (size * 2.3) / (rig.height * rig.scale);
  const unit = scale * rig.scale;
  const x = size / 2 + rig.eyeCenter.x * unit;
  const feet = size * 0.48 - rig.eyeCenter.y * unit;
  useEffect(() => {
    resetPuppet(anim, x, feet);
  }, [anim, x, feet]);
  return <Puppet rig={rig} anim={anim} clock={clock} facing={-1} sceneScale={scale} />;
}
