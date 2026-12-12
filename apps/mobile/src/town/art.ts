import { useImage, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';

/** Codex's layered town art (assets/art/town/layered, see docs/town-art/README.md). */
export const TOWN_ART = {
  bld_gate: require('../../assets/art/town/layered/bld_gate.png'),
  bld_tavern: require('../../assets/art/town/layered/bld_tavern.png'),
  bld_tavern_light: require('../../assets/art/town/layered/bld_tavern_light.png'),
  bld_smithy: require('../../assets/art/town/layered/bld_smithy.png'),
  bld_guild: require('../../assets/art/town/layered/bld_guild.png'),
  bld_market: require('../../assets/art/town/layered/bld_market.png'),
  bld_fountain: require('../../assets/art/town/layered/bld_fountain.png'),
  bld_alchemist: require('../../assets/art/town/layered/bld_alchemist.png'),
  bld_barber: require('../../assets/art/town/layered/bld_barber.png'),
  bld_workshop: require('../../assets/art/town/layered/bld_workshop.png'),
  bld_stables: require('../../assets/art/town/layered/bld_stables.png'),
  bld_castle: require('../../assets/art/town/layered/bld_castle.png'),
  bld_arena: require('../../assets/art/town/layered/bld_arena.png'),
  bld_guildhall: require('../../assets/art/town/layered/bld_guildhall.png'),
  fest_ground: require('../../assets/art/town/layered/fest_ground.png'),
  bld_house_a: require('../../assets/art/town/layered/bld_house_a.png'),
  bld_house_b: require('../../assets/art/town/layered/bld_house_b.png'),
  bld_house_c: require('../../assets/art/town/layered/bld_house_c.png'),
  bld_house_d: require('../../assets/art/town/layered/bld_house_d.png'),
  bld_house_e: require('../../assets/art/town/layered/bld_house_e.png'),
  trees: require('../../assets/art/town/layered/trees.png'),
  decor: require('../../assets/art/town/layered/decor.png'),
  walls: require('../../assets/art/town/layered/walls.png'),
  plot_ground: require('../../assets/art/town/layered/plot_ground.png'),
  flower_woman_walk: require('../../assets/art/town/layered/flower_woman_walk.png'),
  traveller_walk: require('../../assets/art/town/layered/traveller_walk.png'),
  adventurer_walk: require('../../assets/art/town/layered/adventurer_walk.png'),
  merchant_walk: require('../../assets/art/town/layered/merchant_walk.png'),
  chicken_walk: require('../../assets/art/town/layered/chicken_walk.png'),
  chicken_peck: require('../../assets/art/town/layered/chicken_peck.png'),
  chicken_flap: require('../../assets/art/town/layered/chicken_flap.png'),
  bird_flap: require('../../assets/art/town/layered/bird_flap.png'),
  merchant_chase: require('../../assets/art/town/layered/merchant_chase.png'),
  fisherman_boot: require('../../assets/art/town/layered/fisherman_boot.png'),
  forge_fire: require('../../assets/art/town/layered/forge_fire.png'),
  fountain_stream: require('../../assets/art/town/layered/fountain_stream.png'),
  river_sparkle: require('../../assets/art/town/layered/river_sparkle.png'),
  chimney_smoke: require('../../assets/art/town/layered/chimney_smoke.png'),
  basin_ripple: require('../../assets/art/town/layered/basin_ripple.png'),
  watermill_wheel: require('../../assets/art/town/layered/watermill_wheel.png'),
  flag_blue: require('../../assets/art/town/layered/flag_blue.png'),
  flag_red: require('../../assets/art/town/layered/flag_red.png'),
  guard_idle: require('../../assets/art/town/layered/guard_idle.png'),
  guard_run: require('../../assets/art/town/layered/guard_run.png'),
  merchant_wave: require('../../assets/art/town/layered/merchant_wave.png'),
  smith_hammer: require('../../assets/art/town/layered/smith_hammer.png'),
  adventurer_snore: require('../../assets/art/town/layered/adventurer_snore.png'),
  wizard_fire: require('../../assets/art/town/layered/wizard_fire.png'),
  horse_chestnut: require('../../assets/art/town/layered/horse_chestnut.png'),
  horse_white: require('../../assets/art/town/layered/horse_white.png'),
} as const;

export type TownArtName = keyof typeof TOWN_ART;

/** The six opaque terrain tiles, row by row (JPG copies of the PNG tiles, a tenth of the size). */
export const TERRAIN = [
  require('../../assets/art/town/terrain/town_terrain_r0_c0.jpg'),
  require('../../assets/art/town/terrain/town_terrain_r0_c1.jpg'),
  require('../../assets/art/town/terrain/town_terrain_r0_c2.jpg'),
  require('../../assets/art/town/terrain/town_terrain_r1_c0.jpg'),
  require('../../assets/art/town/terrain/town_terrain_r1_c1.jpg'),
  require('../../assets/art/town/terrain/town_terrain_r1_c2.jpg'),
] as const;

export type TownImages = Record<TownArtName, SkImage | null> & { terrain: (SkImage | null)[] };

/** Decoded once per session, so coming back to town is instant. */
let cache: TownImages | null = null;

/** Loads every town image. Returns null until all are decoded. */
export function useTownImages(): TownImages | null {
  // Read once on mount: a cached set skips decoding entirely.
  const [cached] = useState(cache);
  const imgs = {} as Record<TownArtName, SkImage | null>;
  // A fixed list, so the hook order never changes.
  for (const name of Object.keys(TOWN_ART) as TownArtName[]) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    imgs[name] = useImage(cached ? null : TOWN_ART[name]);
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const terrain = TERRAIN.map((t) => useImage(cached ? null : t));
  const ready = !cached && Object.values(imgs).every(Boolean) && terrain.every(Boolean);
  // Once every image is decoded the set never changes, so key it on `ready` alone.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loaded = useMemo(() => (ready ? { ...imgs, terrain } : null), [ready]);
  useEffect(() => {
    if (loaded) cache = loaded;
  }, [loaded]);
  return cached ?? loaded;
}
