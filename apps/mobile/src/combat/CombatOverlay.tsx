import { useEffect } from 'react';
import { Image, useWindowDimensions, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { AbilityState, Cast, FloaterKind } from '../stores/combatStore';
import { colors } from '../theme';
import { ui } from './art/ui';
import { NineSlice, fillImage } from './NineSlice';

const outline = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-0.72, -0.72],
  [0.72, -0.72],
  [-0.72, 0.72],
  [0.72, 0.72],
] as const;

// Only the foreground copy participates in accessibility and layout.
function InkText({ text, style, weight }: { text: string; style: StyleProp<TextStyle>; weight: number }) {
  return (
    <>
      {outline.map(([x, y]) => (
        <Text
          key={x + ':' + y}
          accessible={false}
          aria-hidden
          numberOfLines={1}
          style={[style, { position: 'absolute', color: '#150e10', transform: [{ translateX: x * weight }, { translateY: y * weight }] }]}
        >
          {text}
        </Text>
      ))}
      <Text numberOfLines={1} style={style}>
        {text}
      </Text>
    </>
  );
}

/** HP bar with a pale "chip" that drains a moment after the real bar. */
export function HealthBar({
  hp,
  maxHp,
  width,
  height = 8,
  color = '#c9302a',
  label,
}: {
  hp: number;
  maxHp: number;
  width: number;
  height?: number;
  color?: string;
  /** Text centred on the bar, e.g. "134 / 150". */
  label?: string;
}) {
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  const fill = useSharedValue(ratio);
  const chip = useSharedValue(ratio);

  useEffect(() => {
    if (ratio >= fill.value) {
      fill.value = withTiming(ratio, { duration: 250 });
      chip.value = withTiming(ratio, { duration: 250 });
    } else {
      fill.value = withTiming(ratio, {
        duration: 120,
        easing: Easing.out(Easing.quad),
      });
      chip.value = withDelay(450, withTiming(ratio, { duration: 400, easing: Easing.inOut(Easing.quad) }));
    }
  }, [ratio, fill, chip]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const chipStyle = useAnimatedStyle(() => ({ width: `${chip.value * 100}%` }));

  return (
    <View style={{ width, height: height + 4 }}>
      <NineSlice name="bar_frame" />
      <View style={styles.barTrack}>
        <Animated.View style={[styles.barAbs, { backgroundColor: colors.hpChip }, chipStyle]} />
        <Animated.View style={[styles.barAbs, { backgroundColor: color }, fillStyle]}>
          {(color === '#6cc035' || color === '#c9302a' || color === colors.hp) && (
            <Image source={color === '#6cc035' ? ui.bar_fill_green : ui.bar_fill_red} style={fillImage} resizeMode="stretch" />
          )}
        </Animated.View>
      </View>
      {label !== undefined && (
        <InkText text={label} weight={1.15} style={[styles.barLabel, { lineHeight: height + 4, fontSize: Math.max(10, height - 2) }]} />
      )}
    </View>
  );
}

const FLOATER_STYLE: Record<FloaterKind, { color: string; size: number; rise: number }> = {
  damage: { color: '#ffffff', size: 22, rise: 55 },
  crit: { color: '#ffd22e', size: 42, rise: 70 },
  big: { color: '#ffb347', size: 30, rise: 65 },
  heal: { color: colors.heal, size: 24, rise: 55 },
  miss: { color: '#b8d8ff', size: 20, rise: 45 },
  block: { color: '#c9c9c9', size: 18, rise: 45 },
  info: { color: '#f3e9d2', size: 15, rise: 40 },
  warn: { color: '#ff6b5a', size: 32, rise: 60 },
  dot: { color: '#ff9a3c', size: 18, rise: 40 },
  status: { color: '#d7c6ff', size: 15, rise: 48 },
};

/** "-16" that pops, drifts up and fades. Crits are bigger, gold, and bounce harder. */
export function FloatingText({
  id,
  x,
  y,
  text,
  kind,
  lane = 0,
  onDone,
}: {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: FloaterKind;
  /** Stacking slot: each lane sits higher and a little to one side. */
  lane?: number;
  /** Must be stable. */
  onDone: (id: number) => void;
}) {
  const p = useSharedValue(0);
  // Slides aside (rather than jumping) when a speech bubble appears over its owner.
  const side = useSharedValue(x);
  useEffect(() => {
    side.value = withTiming(x, { duration: 160 });
  }, [side, x]);
  const drift = ((id * 37) % 13) - 6;
  const laneX = [0, -26, 26, -13, 13][lane % 5]!;
  const laneY = -lane * 25;
  const look = FLOATER_STYLE[kind];
  const punchy = kind === 'crit' || kind === 'warn' || kind === 'big';

  useEffect(() => {
    p.value = withTiming(1, {
      duration: punchy ? 1200 : 950,
      easing: Easing.out(Easing.quad),
    });
    const t = setTimeout(() => onDone(id), punchy ? 1250 : 1000);
    return () => clearTimeout(t);
  }, [p, id, onDone, punchy]);

  const style = useAnimatedStyle(() => {
    const v = p.value;
    const pop = v < 0.12 ? 0.4 + (v / 0.12) * (punchy ? 1.2 : 0.8) : (punchy ? 1.6 : 1.2) - Math.min(punchy ? 0.6 : 0.2, (v - 0.12) * 1.5);
    return {
      opacity: v < 0.7 ? 1 : 1 - (v - 0.7) / 0.3,
      transform: [
        { translateX: drift * v + side.value },
        { translateY: -v * look.rise },
        { scale: pop },
        { rotate: `${-7 + (punchy ? Math.sin(v * 20) * (1 - v) * 10 : 0)}deg` },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.floater, { left: laneX - 70, top: y + laneY }, style]}>
      {kind === 'crit' && (
        <View style={styles.critLabelWrap}>
          <InkText text="CRITICAL!" weight={1.4} style={[styles.floaterText, styles.critLabel]} />
        </View>
      )}
      <View>
        <InkText text={text} weight={look.size * 0.095} style={[styles.floaterText, { color: look.color, fontSize: look.size }]} />
      </View>
    </Animated.View>
  );
}

/** Victory / defeat stamp that slams in. */
export function OutcomeBanner({
  outcome,
  onReplay,
  onNext,
  nextLabel = 'Next fight',
}: {
  outcome: 'victory' | 'defeat' | 'timeout';
  onReplay?: () => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withSequence(withTiming(1.15, { duration: 220, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 140 }));
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 1.5),
    transform: [{ scale: 2.2 - p.value * 1.2 }, { rotate: `${-6 + p.value * 3}deg` }],
  }));

  const label = outcome === 'victory' ? 'VICTORY' : outcome === 'defeat' ? 'DEFEAT' : 'STALEMATE';
  const sub =
    outcome === 'victory' ? 'Management has been informed.' : outcome === 'defeat' ? 'Outmanaged by a goblin.' : 'Everyone got bored.';
  const color = outcome === 'victory' ? colors.victory : '#ff9974';

  return (
    <View pointerEvents="box-none" style={styles.bannerWrap}>
      <Animated.View style={[styles.banner, style]}>
        <NineSlice name={outcome === 'victory' ? 'banner_victory' : 'banner_defeat'} />
        <Text style={[styles.bannerText, { color }]}>{label}</Text>
        <Text style={styles.bannerSub}>{sub}</Text>
        {(onReplay || onNext) && (
          <View style={styles.bannerButtons}>
            {onReplay && (
              <Pressable onPress={onReplay} style={styles.bannerBtn}>
                <NineSlice name="btn_menu" />
                <Text style={styles.bannerBtnText}>↺ Replay</Text>
              </Pressable>
            )}
            {onNext && (
              <Pressable onPress={onNext} style={styles.bannerBtn}>
                <NineSlice name="btn_menu_primary" />
                <Text style={styles.bannerBtnText}>{nextLabel} ›</Text>
              </Pressable>
            )}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/** Telegraphed special: name + filling bar over the caster's head. */
export function CastBar({ cast, battleTime, width }: { cast: Cast; battleTime: SharedValue<number>; width: number }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 250 }), withTiming(0, { duration: 250 })), -1);
  }, [pulse]);
  const fill = useAnimatedStyle(() => ({
    width: Math.max(0, Math.min(1, (battleTime.value - cast.start) / (cast.impactAt - cast.start))) * (width - 4),
  }));
  const glow = useAnimatedStyle(() => ({
    borderColor: pulse.value > 0.5 ? '#ff6b5a' : '#7a1f17',
  }));
  return (
    <View pointerEvents="none" style={{ width, alignItems: 'center' }}>
      <Text style={styles.castName} numberOfLines={1}>
        {cast.name}
      </Text>
      <Animated.View style={[styles.castOuter, { width }, glow]}>
        <Animated.View style={[styles.castFill, fill]} />
      </Animated.View>
    </View>
  );
}

/**
 * The "you can do something about this" warning, right above the ability buttons:
 * who is charging what, how long is left, and whether Shield Bash can stop it.
 */
export function CastWarning({
  cast,
  caster,
  battleTime,
  canInterrupt,
}: {
  cast: Cast;
  caster: string;
  battleTime: SharedValue<number>;
  canInterrupt: boolean;
}) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 260 }), withTiming(0, { duration: 260 })), -1);
  }, [pulse]);
  const fill = useAnimatedStyle(() => ({
    width: `${Math.max(0, Math.min(1, (battleTime.value - cast.start) / (cast.impactAt - cast.start))) * 100}%`,
  }));
  const frame = useAnimatedStyle(() => ({
    borderColor: pulse.value > 0.5 ? '#ff6b5a' : '#a3281d',
    transform: [{ scale: 1 + pulse.value * 0.015 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.warn, frame]}>
      <Animated.View style={[styles.warnFill, fill]} />
      <View style={styles.warnRow}>
        <Text style={styles.warnText} numberOfLines={1}>
          ⚠ {caster}: {cast.name.toUpperCase()}
        </Text>
        <Text style={[styles.warnHint, canInterrupt && styles.warnHintGo]} numberOfLines={1}>
          {canInterrupt ? 'Bash to interrupt!' : 'Brace yourself'}
        </Text>
      </View>
    </Animated.View>
  );
}

/** Comic speech bubble that pops in over a character's head. */
export function SpeechBubble({
  text,
  tone = 'shout',
  tail = 'down',
}: {
  text: string;
  tone?: 'shout' | 'meek';
  /** Which way the tail points: down at a head, or right towards a speaker beside it. */
  tail?: 'down' | 'right';
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withSequence(withTiming(1.15, { duration: 160, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 120 }));
  }, [p, text]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.value * 2),
    transform: [{ scale: p.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.bubbleWrap, tail === 'right' ? { top: 0 } : { bottom: 0 }, style]}>
      <View style={styles.bubble}>
        <NineSlice name="bubble" />
        <Text style={[styles.bubbleText, tone === 'meek' && styles.bubbleTextMeek]}>{text}</Text>
      </View>
      <Image
        source={tail === 'right' ? ui.bubble_tail_right : ui.bubble_tail_down}
        style={tail === 'right' ? styles.bubbleTailRight : styles.bubbleTail}
      />
    </Animated.View>
  );
}

/** Big bar across the top of the scene for bosses. */
export function BossBar({ name, hp, maxHp, width }: { name: string; hp: number; maxHp: number; width: number }) {
  return (
    <View pointerEvents="none" style={[styles.bossWrap, { width }]}>
      <View style={styles.bossPlate}>
        <Image source={require('../../assets/art/items/grubbert_crown.png')} style={{ width: 23, height: 15 }} />
        <Text style={styles.bossName} numberOfLines={1}>
          {name}
        </Text>
      </View>
      <HealthBar hp={hp} maxHp={maxHp} width={width} height={12} color="#b8322a" />
    </View>
  );
}

/** One of the three big ability buttons, with a cooldown curtain. */
export function AbilityButton({
  ability,
  battleTime,
  now,
  icon,
  urgent,
  disabled,
  onPress,
}: {
  ability: AbilityState;
  battleTime: SharedValue<number>;
  now: number;
  icon: number;
  /** Pulses: e.g. Shield Bash while an enemy is charging. */
  urgent: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const compact = useWindowDimensions().width < 365;
  const remaining = Math.max(0, ability.readyAt - now);
  const ready = remaining <= 0;
  // Reactive abilities have no real cooldown: once spent, they're done for the fight.
  const spent = !!ability.reactive && !ready;
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value =
      urgent && ready ? withRepeat(withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 220 })), -1) : withTiming(0);
  }, [urgent, ready, pulse]);

  const curtain = useAnimatedStyle(() => {
    const left = Math.max(0, ability.readyAt - battleTime.value);
    const share = left <= 0 ? 0 : ability.cooldownMs > 0 ? Math.min(1, left / ability.cooldownMs) : 1;
    return { height: `${share * 100}%` };
  });
  const ring = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.06 }],
  }));
  const alert = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Pressable onPress={onPress} disabled={disabled || !ready || !!ability.reactive} style={{ flex: 1 }}>
      <Animated.View style={[styles.ability, ring, ready ? styles.ready : { opacity: 0.85 }]}>
        {urgent && ready && <Animated.View style={[styles.urgent, alert]} />}
        {ready && <Image source={ui.card_glow} style={fillImage} resizeMode="stretch" />}
        <View style={styles.iconWell}>
          {/* Square art in a wide slot: crop top and bottom rather than squash it. */}
          <Image source={icon} style={fillImage} resizeMode="cover" />
          {ready && <Image source={ui.card_glow} style={[fillImage, { opacity: urgent ? 0.42 : 0.13 }]} resizeMode="stretch" />}
          <Animated.View pointerEvents="none" style={[styles.curtain, curtain]} />
          {!ready && <InkText text={spent ? 'USED' : Math.ceil(remaining / 1000) + 's'} weight={2.2} style={styles.cooldown} />}
        </View>
        <NineSlice name="card_frame" />
        <Text style={[styles.abilityName, compact && { fontSize: 13 }]} numberOfLines={1}>
          {ability.name}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  warn: {
    flex: 1,
    height: 29,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#2a0d0a',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  warnFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#c32822',
  },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    gap: 8,
  },
  warnText: {
    color: '#fff',
    fontFamily: 'Bree',
    fontSize: 13,
    flexShrink: 1,
    letterSpacing: 0.5,
  },
  warnHint: { color: '#ffb0a6', fontWeight: '700', fontSize: 11 },
  warnHintGo: { color: '#ffe27a', fontFamily: 'Bree' },
  bubbleWrap: {
    position: 'absolute',
    left: -72,
    width: 144,
    alignItems: 'center',
  },
  bubble: { paddingHorizontal: 16, paddingVertical: 11, minHeight: 44, justifyContent: 'center' },
  bubbleText: {
    color: '#2b1d14',
    fontFamily: 'Bree',
    fontSize: 19,
    textAlign: 'center',
  },
  bubbleTextMeek: { fontSize: 15, fontWeight: '700', fontStyle: 'italic' },
  bubbleTail: { width: 25, height: 21, marginTop: -7, marginLeft: -24 },
  bubbleTailRight: { width: 33, height: 24, marginTop: -10, marginLeft: 52 },
  barTrack: { ...StyleSheet.absoluteFill, left: 3, right: 3, top: 2.5, bottom: 2.5, borderRadius: 4, overflow: 'hidden' },
  barAbs: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2, overflow: 'hidden' },
  barLabel: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    textAlign: 'center',
    color: '#fff',
    fontFamily: 'Bree',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  bannerButtons: { flexDirection: 'row', gap: 10, marginTop: 10 },
  bannerBtn: { paddingHorizontal: 17, paddingVertical: 10 },
  bannerBtnText: { color: '#170f14', fontFamily: 'Bree', fontSize: 15 },
  floater: { position: 'absolute', width: 140, alignItems: 'center' },
  critLabel: { color: '#ff5a3c', fontSize: 14, letterSpacing: 1 },
  critLabelWrap: { marginBottom: -8 },
  floaterText: {
    fontFamily: 'Bree',
    fontWeight: '900',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 2 },
    textShadowRadius: 1,
  },
  bannerWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: '6%',
  },
  banner: { paddingHorizontal: 30, paddingVertical: 13, alignItems: 'center', maxWidth: '98%' },
  bannerText: {
    fontSize: 38,
    fontFamily: 'Bree',
    letterSpacing: 4,
    textShadowColor: '#120b10',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 1,
  },
  bannerSub: { color: colors.text, fontFamily: 'Bree', fontSize: 13, marginTop: 2, textAlign: 'center' },
  castName: {
    color: '#ffb0a6',
    fontSize: 11,
    fontWeight: '800',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  castOuter: {
    height: 8,
    borderRadius: 4,
    borderWidth: 2,
    backgroundColor: '#2a0d0a',
    overflow: 'hidden',
  },
  castFill: { height: '100%', backgroundColor: '#ff6b5a' },
  bossWrap: { alignItems: 'center', gap: 2 },
  bossPlate: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#15202bf5', paddingHorizontal: 14, borderRadius: 6 },
  bossName: {
    fontFamily: 'Bree',
    color: colors.text,
    fontSize: 16,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  ability: { flex: 1, borderRadius: 10, boxShadow: '0px 2px 2px #170f14' },
  ready: { boxShadow: '0px 0px 6px 1px #ffbc32' },
  urgent: { ...StyleSheet.absoluteFill, borderRadius: 10, boxShadow: '0px 0px 12px 4px #ff3921' },
  iconWell: {
    position: 'absolute',
    left: 4,
    right: 4,
    top: 4,
    bottom: 26,
    borderRadius: 7,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  abilityName: {
    position: 'absolute',
    bottom: 1,
    height: 29,
    lineHeight: 29,
    color: '#21151a',
    width: '100%',
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Bree',
  },
  curtain: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  cooldown: {
    position: 'absolute',
    color: '#fff',
    fontSize: 32,
    fontFamily: 'Bree',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
});
