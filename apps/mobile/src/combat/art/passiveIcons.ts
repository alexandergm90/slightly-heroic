import type { ImageSourcePropType } from 'react-native';
import { STAT_ICON } from '../../gear/art';

/** Painted passive icons, keyed by passive id. */
export const PASSIVE_ICONS: Record<string, ImageSourcePropType> = {
  thick_skull: require('../../../assets/art/passives/thick_skull.png'),
  stubborn: require('../../../assets/art/passives/stubborn.png'),
  big_swings: require('../../../assets/art/passives/big_swings.png'),
  shield_practice: require('../../../assets/art/passives/shield_practice.png'),
  bad_loser: require('../../../assets/art/passives/bad_loser.png'),
  stubborn_streak: require('../../../assets/art/passives/stubborn_streak.png'),
  light_fingers: require('../../../assets/art/passives/light_fingers.png'),
  opportunist: require('../../../assets/art/passives/opportunist.png'),
  coated_blades: require('../../../assets/art/passives/coated_blades.png'),
  slippery: require('../../../assets/art/passives/slippery.png'),
  quick_hands: require('../../../assets/art/passives/quick_hands.png'),
  encore: require('../../../assets/art/passives/encore.png'),
  thick_glasses: require('../../../assets/art/passives/thick_glasses.png'),
  pre_warmed: require('../../../assets/art/passives/pre_warmed.png'),
  pyromaniac: require('../../../assets/art/passives/pyromaniac.png'),
  absent_minded: require('../../../assets/art/passives/absent_minded.png'),
  overthinker: require('../../../assets/art/passives/overthinker.png'),
  show_off: require('../../../assets/art/passives/show_off.png'),
  early_riser: require('../../../assets/art/passives/early_riser.png'),
  chicken_whisperer: require('../../../assets/art/passives/chicken_whisperer.png'),
  patient_hunter: require('../../../assets/art/passives/patient_hunter.png'),
  keen_eye: require('../../../assets/art/passives/keen_eye.png'),
  take_the_shot: require('../../../assets/art/passives/take_the_shot.png'),
  volley_expert: require('../../../assets/art/passives/volley_expert.png'),
};

export const passiveIconOf = (id: string): ImageSourcePropType => PASSIVE_ICONS[id] ?? STAT_ICON.crit;
