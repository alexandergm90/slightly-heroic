// Static Metro references. Use the individual banner and fire cells to avoid bundling duplicate sheets.
export const entryArt = {
  intro_bg: require('../../assets/art/intro/intro_bg.png'),
  intro_clouds: require('../../assets/art/intro/intro_clouds.png'),
  intro_banner_a: require('../../assets/art/intro/intro_banner_a.png'),
  intro_banner_b: require('../../assets/art/intro/intro_banner_b.png'),
  intro_warrior: require('../../assets/art/intro/intro_warrior.png'),
  intro_warrior_b: require('../../assets/art/intro/intro_warrior_b.png'),
  intro_chicken: require('../../assets/art/intro/intro_chicken.png'),
  intro_chicken_b: require('../../assets/art/intro/intro_chicken_b.png'),
  intro_chicken_squawk: require('../../assets/art/intro/intro_chicken_squawk.png'),
  intro_dust: require('../../assets/art/intro/intro_dust.png'),
  intro_feathers: require('../../assets/art/intro/intro_feathers.png'),
  charged_games: require('../../assets/art/intro/charged_games.png'),
  tavern_bg: require('../../assets/art/tavern/tavern_bg.png'),
  tavern_barkeep: require('../../assets/art/tavern/tavern_barkeep.png'),
  tavern_barkeep_b: require('../../assets/art/tavern/tavern_barkeep_b.png'),
  tavern_cat: require('../../assets/art/tavern/tavern_cat.png'),
  tavern_cat_b: require('../../assets/art/tavern/tavern_cat_b.png'),
  tavern_fire_a: require('../../assets/art/tavern/tavern_fire_a.png'),
  tavern_fire_b: require('../../assets/art/tavern/tavern_fire_b.png'),
  tavern_fire_c: require('../../assets/art/tavern/tavern_fire_c.png'),
  tavern_stage: require('../../assets/art/tavern/tavern_stage.png'),
} as const;

// Placement in the original portrait artwork, before scaling to the viewport.
export const entryLayout = {
  width: 1290,
  height: 2796,
  intro: {
    clouds: { left: 0, top: 356, width: 1290, height: 347 },
    bannerA: { left: 14, top: 795, width: 348, height: 728 },
    bannerB: { left: 1123, top: 1000, width: 165, height: 345 },
    warrior: { left: 327, top: 1110, width: 900, height: 1100 },
    chicken: { left: 4, top: 1610, width: 420, height: 420 },
  },
  tavern: {
    barkeep: { left: 7, top: 568, width: 480, height: 320 },
    fire: { left: 1045, top: 868, width: 177, height: 159 },
    stage: { left: 195, top: 1140, width: 900, height: 300 },
    heroFeet: { x: 645, y: 1258 },
    cat: { left: 963, top: 1062, width: 313, height: 313 },
  },
} as const;

export const entryStrips = {
  intro_dust: { count: 3, cellWidth: 256, cellHeight: 224 },
  intro_feathers: { count: 4, cellWidth: 224, cellHeight: 224 },
} as const;
