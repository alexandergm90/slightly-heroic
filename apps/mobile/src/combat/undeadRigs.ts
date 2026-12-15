import type { PartId } from './art/manifest';
import type { Barks, Part, PuppetRig, Shape, Tint, UndeadBody } from './rigs';

const art = (...parts: PartId[]): Shape[] => parts.map((part) => ({ kind: 'image', part }));
const limb = (x: number, y: number, ...parts: PartId[]): Part => ({ pivot: { x, y }, shapes: art(...parts) });

function face(body: UndeadBody | 'ghost' | 'restin_skull') {
  return {
    eyeCenter: { x: 9, y: body === 'restin_skull' ? -45 : -99 },
    eyes: art(`characters/${body}/eyes_open`),
    wide: art(`characters/${body}/eyes_wide`),
    happy: art(`characters/${body}/eyes_happy`),
    worried: art(`characters/${body}/eyes_worried`),
    hurt: art(`characters/${body}/eyes_hurt`),
    dizzy: art(`characters/${body}/eyes_dizzy`),
    deadEyes: art(`characters/${body}/eyes_dead`),
  };
}

type Coat = 'pensioner_cardigan' | 'long_service_cardigan' | 'restin_tabard' | 'gravedigger_apron';

// Shoulder and wrist coordinates match the hero. The reaching hands are part of
// the outstretched sleeves, so the fork turns with the arm instead of the wrist.
function bodyRig(body: UndeadBody, idlePhase: number, barks: Barks, coat?: Coat): PuppetRig {
  const reaching = body === 'zombie' && !coat;
  const front = limb(-14, -71, reaching ? 'characters/zombie/armFront_reach' : `characters/${body}/armFront`);
  const back = limb(10, -71, reaching ? 'characters/zombie/armBack_reach' : `characters/${body}/armBack`);
  if (coat) {
    front.shapes.push(...art(`items/${coat}/armFront`));
    back.shapes.push(...art(`items/${coat}/armBack`));
  }
  return {
    scale: 1, height: 120, idlePhase, barks,
    legBack: limb(-5, -40, `characters/${body}/legBack`),
    legFront: limb(5, -40, `characters/${body}/legFront`),
    torso: limb(0, -40, `characters/${body}/torso`),
    outfit: coat ? art(`items/${coat}/torso`) : undefined,
    armFront: front,
    armBack: back,
    grip: reaching ? undefined : art(`characters/${body}/grip`),
    head: limb(0, -82, `characters/${body}/head`),
    ...face(body),
  };
}

function skeleton(phase: number, barks: Barks, pileTint: Tint, coat?: Exclude<Coat, 'gravedigger_apron'>): PuppetRig {
  return { ...bodyRig('skeleton', phase, barks, coat), pileTint };
}

function zombie(phase: number, barks: Barks, coat?: 'gravedigger_apron'): PuppetRig {
  return bodyRig('zombie', phase, barks, coat);
}

function flyer(height: number, idlePhase: number, barks: Barks, torso?: PartId): PuppetRig {
  return {
    scale: 1, flying: true, height, idlePhase, barks,
    legBack: limb(-5, -40), legFront: limb(5, -40),
    torso: torso ? limb(0, -40, torso) : limb(0, -40),
    armFront: limb(-9, -74), armBack: limb(9, -74),
    head: limb(0, -82), eyes: [], deadEyes: [], eyeCenter: { x: 0, y: -60 },
  };
}

function ghost(barks: Barks, tenant = false): PuppetRig {
  return {
    ...flyer(tenant ? 149 : 142, tenant ? 2.6 : 1.1, barks, 'characters/ghost/torso'),
    ...face('ghost'),
    head: limb(0, -82, 'characters/ghost/head'),
    armBack: limb(9, -74, 'characters/ghost/armBack'),
    armFront: limb(-9, -74, 'characters/ghost/armFront'),
    ...(tenant ? {
      skin: [1.08, 0.86, 1] as Tint,
      outfit: art('characters/ghost/tenant_shawl'),
      headgear: art('characters/ghost/tenant_curlers'),
      mainHand: art('characters/ghost/tenant_keys'),
    } : {}),
  };
}

const PENSIONER_BARKS: Barks = {
  ouch: ['My hip!', 'Mind the joints!', 'I was in the war, you know.'],
  death: ['Back in my day...', 'Wake me for lunch.'],
  low: ['Six hundred years, and THIS?'],
  win: ['Still got it.', 'Kids today.'],
  rise: ['Not so fast.', "I haven't clocked off!", 'Where was I?'],
  dodge: ['Too slow, sonny.'],
  chicken: ['A CHICKEN? In MY crypt?'],
};

const ARCHER_BARKS: Barks = {
  ouch: ['Zero hours! Zero!', 'I want a union rep!'],
  death: ['Do I still get paid for today?'],
  rise: ['Back on shift.', "They don't pay me enough for this."],
  win: ['Bullseye. Literally.'],
};

const LONG_SERVICE_BARKS: Barks = {
  ouch: ['Two hundred years at this desk!', 'I have a certificate!'],
  death: ['Is there cake?'],
  rise: ['Another year of service!', 'You cannot fire me. I have tenure.'],
  win: ['Employee of the century.'],
};

const RESTIN_BARKS: Barks = {
  ouch: ['A scratch!', 'Is that the best you have?', 'Mind the armour, it was my father\'s.'],
  low: ['None shall pass. I have very clear instructions.', "Admittedly, they're six hundred years old."],
  death: ['Tell them... I was never notified...'],
  win: ['Duty done. Again.', 'Next!'],
  charging: ['Have at thee!', 'For the family vault!', 'En garde!'],
  stunned: ['Rude.'],
  split: ['Oh, for the love of—', 'Has anyone seen my legs?'],
  rise: ["I haven't finished my shift.", "I'm not dead. I'm on a break."],
};

const GHOST_BARKS: Barks = {
  ouch: ['Oooo-OW!', 'That went right through me. Rude.'],
  death: ['Finally... the light...', 'Ooooo... oh.'],
  win: ['Boo. Booooo.'],
  dodge: ['Through me! Ha!'],
  charging: ['Oooooooo...', 'OOOOOOOOO!'],
  chicken: ['A haunted chicken?!'],
};

const TENANT_BARKS: Barks = {
  ...GHOST_BARKS,
  ouch: ['I have a lease!', 'Get OUT of my room!'],
  death: ['My deposit...'],
  charging: ['WAAAAAAIL!', 'The rent is DUE!'],
};

const ZOMBIE_BARKS: Barks = {
  ouch: ['Uuurgh.', 'Mmmmh. Ow.'],
  death: ['Uuuuuh... finally.', 'Clocking... off...'],
  low: ['Braaai... break. I need a break.'],
  win: ['Mmmh. Lunch.'],
  charging: ['Hnnnnngh...', 'Cuddle...'],
  stunned: ['Hnh?'],
};

const TEMP_BARKS: Barks = { ...ZOMBIE_BARKS, ouch: ['Hey! I was eating that!'], win: ['Seconds!'], charging: ['Buffet time...', 'Mmmmh... snack...'] };

const MORT_BARKS: Barks = {
  ouch: ['Watch the shovel!', 'I buried better than you.'],
  low: ["I'll need a bigger hole."],
  death: ['Bury me... properly... for once...'],
  win: ['Another one for the plot.'],
  charging: ['Hold still.', 'This will only take a dig.'],
  stunned: ['Mmf.'],
};

export const SKELETON_PENSIONER_RIG: PuppetRig = {
  ...skeleton(2.3, PENSIONER_BARKS, [1, 1, 1], 'pensioner_cardigan'),
  height: 127,
  mainHand: art('items/walking_stick'),
  headgear: art('items/flat_cap'),
};
export const SKELETON_ARCHER_RIG: PuppetRig = {
  ...skeleton(3.4, ARCHER_BARKS, [0.83, 0.92, 1.2]),
  ranged: true,
  halfWidth: 42,
  cape: art('items/archer_quiver'),
  outfit: art('items/archer_lanyard/torso'),
  mainHand: art('items/bone_bow'),
};
export const LONG_SERVICE_RIG: PuppetRig = {
  ...skeleton(0.9, LONG_SERVICE_BARKS, [1.2, 0.72, 0.95], 'long_service_cardigan'),
  height: 146,
  mainHand: art('items/walking_stick'),
  headgear: art('items/party_hat'),
  offHand: art('items/carriage_clock'),
};
export const SHAMBLING_ZOMBIE_RIG: PuppetRig = {
  ...zombie(3.7, ZOMBIE_BARKS),
  outfit: art('items/temp_lanyard'),
};
export const RAVENOUS_TEMP_RIG: PuppetRig = {
  ...zombie(1.3, TEMP_BARKS),
  outfit: art('items/temp_bib'),
  mainHand: art('items/staff_fork'),
};
export const MORT_RIG: PuppetRig = {
  ...zombie(0.5, MORT_BARKS, 'gravedigger_apron'),
  height: 124,
  mainHand: art('items/morts_shovel'),
  headgear: art('items/flat_cap'),
};
export const HAUNTING_GHOST_RIG = ghost(GHOST_BARKS);
export const WAILING_TENANT_RIG = ghost(TENANT_BARKS, true);

export const SIR_RESTIN_RIG: PuppetRig = {
  ...skeleton(0.4, RESTIN_BARKS, [0.9, 0.82, 1.3], 'restin_tabard'),
  height: 150,
  // The shield is held out front and the lance is long: stand off further than the default for his size.
  reach: 140,
  mainHand: art('items/restin_lance'),
  offHand: art('items/restin_shield'),
  headgear: art('items/sir_restins_visor'),
  pieces: { restin_skull: ['head'], restin_sword_arm: ['armFront', 'mainHand'], restin_shield: ['offHand'] },
};

export const RESTIN_SKULL_RIG: PuppetRig = {
  ...flyer(87, 0.7, { ouch: ['My face!'], death: ['I can see my house from here.'], win: ['Chomp.'] }),
  ...face('restin_skull'),
  head: limb(0, -30, 'characters/restin_skull/head'),
  scale: 1.1,
};
export const RESTIN_SWORD_ARM_RIG = flyer(95, 1.9, {
  ouch: ['(angry rattling)'], death: ['(sad rattling)'],
}, 'characters/restin_sword_arm/torso');
export const RESTIN_SHIELD_RIG = flyer(96, 3.1, {
  ouch: ['(a dull clang)'], death: ['(a final clang)'],
}, 'characters/restin_shield/torso');

/** Keep the intact rig immutable across retries and independent piece losses. */
export function withoutPieces(rig: PuppetRig, missing: readonly string[]): PuppetRig {
  const out = { ...rig };
  for (const id of missing) {
    for (const part of rig.pieces?.[id] ?? []) {
      if (part === 'head') {
        out.head = limb(0, -82, 'characters/skeleton/restin_neck_stump');
        out.eyes = out.deadEyes = [];
        out.wide = out.hurt = out.happy = out.dizzy = out.worried = out.headgear = undefined;
      } else if (part === 'armFront') {
        out.armFront = limb(-14, -71, 'characters/skeleton/restin_empty_sleeve');
        out.grip = undefined;
      } else if (part === 'offHand') {
        out.offHand = art('characters/skeleton/restin_shield_strap');
      } else {
        out.mainHand = undefined;
      }
    }
  }
  return out;
}

export const UNDEAD_RIGS: Record<string, PuppetRig> = {
  skeleton_pensioner: SKELETON_PENSIONER_RIG,
  skeleton_archer: SKELETON_ARCHER_RIG,
  long_service_skeleton: LONG_SERVICE_RIG,
  shambling_zombie: SHAMBLING_ZOMBIE_RIG,
  ravenous_temp: RAVENOUS_TEMP_RIG,
  mort: MORT_RIG,
  haunting_ghost: HAUNTING_GHOST_RIG,
  wailing_tenant: WAILING_TENANT_RIG,
  sir_restin: SIR_RESTIN_RIG,
  restin_skull: RESTIN_SKULL_RIG,
  restin_sword_arm: RESTIN_SWORD_ARM_RIG,
  restin_shield: RESTIN_SHIELD_RIG,
};
