import type { ImageSourcePropType } from 'react-native';
import type { EnemyKey, GuntherMood, Specialization } from '@slightly-heroic/game-data';
import { ui } from '../combat/art/ui';

/**
 * Art for The Tipsy Hen. Until the pieces in docs/tavern-art-prompt.md arrive, the existing tavern
 * art stands in: swap the requires here when the files land, nothing else changes.
 */
const barkeepAsleep = [require('../../assets/art/tavern/tavern_barkeep.png'), require('../../assets/art/tavern/tavern_barkeep_b.png')];

export const TAVERN_ART = {
  /** 1290 × 2796 design pixels. */
  bg: require('../../assets/art/tavern/tavern_bg.jpg') as ImageSourcePropType,
  fire: [
    require('../../assets/art/tavern/tavern_fire_a.png'),
    require('../../assets/art/tavern/tavern_fire_b.png'),
    require('../../assets/art/tavern/tavern_fire_c.png'),
  ] as ImageSourcePropType[],
  cat: [require('../../assets/art/tavern/tavern_cat.png'), require('../../assets/art/tavern/tavern_cat_b.png')] as ImageSourcePropType[],
  /** Placeholder: the sleeping barkeep for every mood until gunther_*.png exist. */
  gunther: {
    idle: barkeepAsleep,
    polish: barkeepAsleep,
    laugh: barkeepAsleep,
    unimpressed: barkeepAsleep,
    surprised: barkeepAsleep,
    point: barkeepAsleep,
  } as Record<GuntherMood, ImageSourcePropType[]>,
};

/** Design-pixel placement of the scene's pieces in tavern_bg (x, y, w, h). */
export const TAVERN_LAYOUT = {
  design: { w: 1290, h: 2796 },
  /** Where the hero's feet go (on the rug). */
  heroFoot: { x: 760, y: 1250 },
  gunther: [-60, 905, 720 * 0.62, 480 * 0.62] as const,
  fire: [1033, 1045, 320 * 0.62, 288 * 0.62] as const,
  cat: [930, 1120, 540 * 0.4, 540 * 0.4] as const,
};

export const ENEMY_PORTRAIT: Partial<Record<EnemyKey, ImageSourcePropType>> = {
  goblin: ui.goblin,
  goblin_brute: ui.goblin_brute,
  goblin_archer: ui.goblin_archer,
  goblin_intern: ui.goblin_intern,
  king_grubbert: ui.king_grubbert,
};

/** Giver portraits: empty until `givers/<key>_portrait.png` exist; the card draws a medallion instead. */
export const GIVER_PORTRAIT: Partial<Record<string, ImageSourcePropType>> = {};

/** Placeholder medallion colours per giver. */
export const GIVER_COLOR: Record<string, string> = {
  bertram: '#d9a441',
  marigold: '#8a5aa8',
  pip: '#4f8fc0',
  gunther: '#b5482f',
  clerk: '#6b8a5a',
  oswin: '#8a6430',
  hilda: '#c0703a',
  zed: '#3f4f8a',
};

/** Ribbon colours; standard offers get none. */
export const RIBBON: Record<Specialization, { bg: string; fg: string } | null> = {
  standard: null,
  experience: { bg: '#2f6fae', fg: '#fff4dc' },
  treasure: { bg: '#d9a441', fg: '#2b1d14' },
  equipment: { bg: '#7a4f2a', fg: '#fff4dc' },
  dangerous: { bg: '#b0302a', fg: '#fff4dc' },
};
