import { Canvas, Group, Line, Oval, vec, useClock } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  playBowDraw,
  playCast,
  playHit,
  playMeleeSwing,
  playVictory,
  resetPuppet,
  usePuppetAnim,
  type PuppetAnim,
} from '../combat/animations';
import { usePartImages } from '../combat/art/manifest';
import type { HeroClassKey } from '../combat/equipment';
import { ArtContext, Puppet } from '../combat/Puppet';
import { colors } from '../theme';
import { BODY_TYPES, dressedHero, HAIRSTYLE_KEYS, OUTFITS, RACE_INFO, RACES, type Gender, type HairstyleKey, type OutfitChoice } from './races';

/**
 * Prototype: every race × body type on the shared hero frame, side by side, so we can judge
 * whether stretching one set of armour art holds up before any race art is made.
 */
const CLASSES: HeroClassKey[] = ['warrior', 'rogue', 'ranger', 'wizard'];
const CLASS_NAME: Record<HeroClassKey, string> = { warrior: 'Warrior', rogue: 'Rogue', ranger: 'Ranger', wizard: 'Wizard' };
const OUTFIT_NAME: Record<OutfitChoice, string> = { starter: 'Class starter', leather: 'Leather', royal: 'Royal loot', bare: 'Bare' };

export function CharacterLab() {
  const [failed, setFailed] = useState(false);
  const images = usePartImages((e) => {
    console.warn('Character art', e);
    setFailed(true);
  });
  if (!failed && Object.values(images).some((i) => !i)) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.dim}>Summoning heroes…</Text>
      </View>
    );
  }
  return <Lab images={failed ? null : images} />;
}

function attack(a: PuppetAnim, cls: HeroClassKey) {
  if (cls === 'ranger') playBowDraw(a, 700, 280, 1);
  else if (cls === 'wizard') playCast(a, 650, 450, 1);
  else playMeleeSwing(a, 520, 1);
}

function Lab({ images }: { images: ReturnType<typeof usePartImages> | null }) {
  const insets = useSafeAreaInsets();
  const clock = useClock();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cls, setCls] = useState<HeroClassKey>('warrior');
  const [outfit, setOutfit] = useState<OutfitChoice>('starter');
  const [hat, setHat] = useState(true);
  const [gender, setGender] = useState<Gender>('male');
  // undefined = each race's default hairstyle.
  const [hair, setHair] = useState<HairstyleKey | undefined>(undefined);
  const [jewellery, setJewellery] = useState(true);
  const [tone, setTone] = useState(0);
  const [auto, setAuto] = useState(true);
  const [zoom, setZoom] = useState(false);

  // One puppet per race × body type, row by row.
  const a0 = usePuppetAnim();
  const a1 = usePuppetAnim();
  const a2 = usePuppetAnim();
  const a3 = usePuppetAnim();
  const a4 = usePuppetAnim();
  const a5 = usePuppetAnim();
  const a6 = usePuppetAnim();
  const a7 = usePuppetAnim();
  const anims = [a0, a1, a2, a3, a4, a5, a6, a7];

  const cells = useMemo(
    () =>
      RACES.flatMap((race) =>
        BODY_TYPES.map((body) => ({
          race,
          body,
          rig: dressedHero(race, gender, body, cls, outfit, hat, { skinTone: tone, hair, accessory: jewellery ? undefined : null }),
        })),
      ),
    [cls, outfit, hat, tone, gender, hair, jewellery],
  );

  const cols = 2;
  const rows = RACES.length;
  const cellW = size.w / cols;
  const cellH = size.h / rows;
  // Fit the tallest hero (~130 units incl. hat) into a row, leaving room for the label.
  const sceneScale = Math.max(0.3, Math.min((cellH - 22) / 135, cellW / 120)) * (zoom ? 1.9 : 1);
  const feet = (i: number) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    return { x: col * cellW + cellW * 0.42, y: row * cellH + cellH - 6 + (zoom ? 60 * sceneScale : 0) };
  };

  useEffect(() => {
    if (!size.w) return;
    anims.forEach((a, i) => resetPuppet(a, feet(i).x, feet(i).y));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, size.h, zoom]);

  useEffect(() => {
    if (!auto) return;
    const go = () => anims.forEach((a, i) => setTimeout(() => attack(a, cls), i * 70));
    go();
    const id = setInterval(go, 2200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, cls]);

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      <View style={styles.stage} onLayout={onLayout}>
        {size.w > 0 && (
          <Canvas style={StyleSheet.absoluteFill}>
            <ArtContext.Provider value={images}>
              {cells.map((c, i) => {
                const f = feet(i);
                return (
                  <Group key={`${c.race}-${c.body}`} clip={{ x: (i % cols) * cellW, y: Math.floor(i / cols) * cellH, width: cellW, height: cellH }}>
                    <Line
                      p1={vec((i % cols) * cellW + 8, f.y)}
                      p2={vec((i % cols) * cellW + cellW - 8, f.y)}
                      color={colors.border}
                      strokeWidth={1}
                    />
                    <Oval x={f.x - 30 * sceneScale} y={f.y - 5 * sceneScale} width={60 * sceneScale} height={10 * sceneScale} color="#00000055" />
                    <Puppet rig={c.rig} anim={anims[i]!} clock={clock} facing={1} sceneScale={sceneScale} />
                  </Group>
                );
              })}
            </ArtContext.Provider>
          </Canvas>
        )}
        {cells.map((c, i) => (
          <Text
            key={`l-${i}`}
            style={[styles.label, { left: (i % cols) * cellW + 8, top: Math.floor(i / cols) * cellH + 4 }]}
          >
            {RACE_INFO[c.race].name} · {c.body}
          </Text>
        ))}
      </View>

      <ScrollView style={styles.controls} contentContainerStyle={{ gap: 8, padding: 10 }}>
        <Row label="Hero">
          <Chip on={gender === 'male'} text="Male" onPress={() => setGender('male')} />
          <Chip on={gender === 'female'} text="Female" onPress={() => setGender('female')} />
          <Chip
            on={hair !== undefined}
            text={`Hair: ${hair ?? 'race default'}`}
            onPress={() => {
              const i = hair === undefined ? 0 : HAIRSTYLE_KEYS.indexOf(hair) + 1;
              setHair(i >= HAIRSTYLE_KEYS.length ? undefined : HAIRSTYLE_KEYS[i]);
            }}
          />
          <Chip on={jewellery} text="Jewellery" onPress={() => setJewellery(!jewellery)} />
        </Row>
        <Row label="Class">
          {CLASSES.map((k) => (
            <Chip key={k} on={cls === k} text={CLASS_NAME[k]} onPress={() => setCls(k)} />
          ))}
        </Row>
        <Row label="Outfit">
          {OUTFITS.map((o) => (
            <Chip key={o} on={outfit === o} text={OUTFIT_NAME[o]} onPress={() => setOutfit(o)} />
          ))}
        </Row>
        <Row label="Show">
          <Chip on={hat} text="Helmet" onPress={() => setHat(!hat)} />
          <Chip on={zoom} text="Zoom face" onPress={() => setZoom(!zoom)} />
          <Chip on={false} text={`Skin ${tone + 1}`} onPress={() => setTone((tone + 1) % 4)} />
        </Row>
        <Row label="Play">
          <Chip on={auto} text="Auto attack" onPress={() => setAuto(!auto)} />
          <Chip on={false} text="Attack" onPress={() => anims.forEach((a) => attack(a, cls))} />
          <Chip on={false} text="Hit" onPress={() => anims.forEach((a) => playHit(a, 1, 1.4))} />
          <Chip
            on={false}
            text="Cheer"
            onPress={() => {
              setAuto(false);
              anims.forEach((a) => playVictory(a));
            }}
          />
          <Chip
            on={false}
            text="Reset"
            onPress={() => anims.forEach((a, i) => resetPuppet(a, feet(i).x, feet(i).y))}
          />
        </Row>
      </ScrollView>
    </View>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

function Chip({ on, text, onPress }: { on: boolean; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  dim: { color: colors.textDim },
  stage: { flex: 1 },
  label: { position: 'absolute', color: colors.textDim, fontSize: 12, fontWeight: '700' },
  controls: { maxHeight: 210, backgroundColor: colors.panel, borderTopColor: colors.border, borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowLabel: { color: colors.textDim, width: 46, fontSize: 12, paddingTop: 6 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderColor: colors.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  chipOn: { backgroundColor: colors.panelLight, borderColor: colors.gold },
  chipText: { color: colors.textDim, fontSize: 12 },
  chipTextOn: { color: colors.gold, fontWeight: '700' },
});
