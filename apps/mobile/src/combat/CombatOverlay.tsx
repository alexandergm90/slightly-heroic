import { useEffect } from 'react';
import { Image, useWindowDimensions, Pressable, StyleSheet, Text, View } from 'react-native';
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

/** HP bar with a pale "chip" that drains a moment after the real bar. */
export function HealthBar({
  hp,
  maxHp,
  width,
  height = 8,
  color = colors.hp,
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
    <View style={[styles.barOuter, { width, height: height + 4, borderRadius: 4 }]}>
      <Animated.View style={[styles.barAbs, { height, borderRadius: 1, backgroundColor: colors.hpChip }, chipStyle]} />
      <Animated.View style={[styles.barAbs, { height, borderRadius: 1, backgroundColor: color }, fillStyle]}>
        <View style={{ height: '32%', backgroundColor: '#ffffff40' }} />
      </Animated.View>
      {label !== undefined && (
        <Text style={[styles.barLabel, { lineHeight: height + 2, fontSize: Math.max(10, height - 2) }]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </View>
  );
}

const FLOATER_STYLE: Record<FloaterKind, { color: string; size: number; rise: number }> = {
  damage: { color: '#ffffff', size: 22, rise: 55 },
  crit: { color: colors.gold, size: 34, rise: 70 },
  big: { color: '#ffb347', size: 30, rise: 65 },
  heal: { color: colors.heal, size: 24, rise: 55 },
  miss: { color: '#b8d8ff', size: 20, rise: 45 },
  block: { color: '#c9c9c9', size: 18, rise: 45 },
  info: { color: '#f3e9d2', size: 15, rise: 40 },
  warn: { color: '#ff6b5a', size: 32, rise: 60 },
};

/** "-16" that pops, drifts up and fades. Crits are bigger, gold, and bounce harder. */
export function FloatingText({
  id,
  x,
  y,
  text,
  kind,
  onDone,
}: {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: FloaterKind;
  /** Must be stable. */
  onDone: (id: number) => void;
}) {
  const p = useSharedValue(0);
  const drift = ((id * 37) % 31) - 15;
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
        { translateX: drift * v },
        { translateY: -v * look.rise },
        { scale: pop },
        { rotate: `${punchy ? Math.sin(v * 20) * (1 - v) * 10 : 0}deg` },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.floater, { left: x - 70, top: y }, style]}>
      {[-1, 1].flatMap((dx) =>
        [-1, 1].map((dy) => (
          <Text
            key={dx + ':' + dy}
            accessible={false}
            style={[
              styles.floaterText,
              {
                position: 'absolute',
                color: '#110a10',
                fontSize: look.size,
                transform: [{ translateX: dx * 1.4 }, { translateY: dy * 1.4 }],
              },
            ]}
          >
            {text}
          </Text>
        )),
      )}
      <Text style={[styles.floaterText, { color: look.color, fontSize: look.size }]}>{text}</Text>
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
  const color = outcome === 'victory' ? colors.victory : colors.defeat;

  return (
    <View pointerEvents="box-none" style={styles.bannerWrap}>
      <Animated.View style={[styles.banner, { borderColor: color }, style]}>
        <Text style={[styles.bannerText, { color }]}>{label}</Text>
        <Text style={styles.bannerSub}>{sub}</Text>
        {(onReplay || onNext) && (
          <View style={styles.bannerButtons}>
            {onReplay && (
              <Pressable onPress={onReplay} style={styles.bannerBtn}>
                <Text style={styles.bannerBtnText}>↺ Replay</Text>
              </Pressable>
            )}
            {onNext && (
              <Pressable onPress={onNext} style={[styles.bannerBtn, styles.bannerBtnPrimary]}>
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
    <Animated.View pointerEvents="none" style={[styles.bubbleWrap, style]}>
      <View style={[styles.bubble, tone === 'meek' && styles.bubbleMeek]}>
        <Text style={[styles.bubbleText, tone === 'meek' && styles.bubbleTextMeek]}>{text}</Text>
      </View>
      <View style={[styles.bubbleTail, tone === 'meek' && styles.bubbleTailMeek, tail === 'right' && styles.bubbleTailRight]} />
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
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value =
      urgent && ready ? withRepeat(withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 220 })), -1) : withTiming(0);
  }, [urgent, ready, pulse]);

  const curtain = useAnimatedStyle(() => {
    const left = Math.max(0, ability.readyAt - battleTime.value);
    return { height: `${Math.min(1, left / ability.cooldownMs) * 100}%` };
  });
  const ring = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.06 }],
    borderColor: pulse.value > 0.5 ? '#ff6b5a' : ready ? colors.gold : colors.border,
  }));

  return (
    <Pressable onPress={onPress} disabled={disabled || !ready} style={{ flex: 1 }}>
      <Animated.View style={[styles.ability, ring, !ready && { opacity: 0.85 }]}>
        <View style={styles.iconWell}>
          <Image source={icon} style={{ ...StyleSheet.absoluteFill, width: '100%', height: '100%' }} resizeMode="stretch" />
          <Animated.View pointerEvents="none" style={[styles.curtain, curtain]} />
          {!ready && <Text style={styles.cooldown}>{Math.ceil(remaining / 1000)}s</Text>}
        </View>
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
    bottom: 0,
    alignItems: 'center',
  },
  bubble: {
    backgroundColor: '#fff1d2',
    borderColor: '#2b1d14',
    borderWidth: 2.5,
    borderRadius: 30,
    borderBottomLeftRadius: 19,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  bubbleMeek: { backgroundColor: '#f1efe6', borderRadius: 18 },
  bubbleText: {
    color: '#2b1d14',
    fontFamily: 'Bree',
    fontSize: 19,
    textAlign: 'center',
  },
  bubbleTextMeek: { fontSize: 15, fontWeight: '700', fontStyle: 'italic' },
  bubbleTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 11,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#2b1d14',
    marginTop: -1,
    marginLeft: -24,
  },
  bubbleTailMeek: { borderTopColor: '#2b1d14' },
  bubbleTailRight: { marginLeft: 70, transform: [{ rotate: '-35deg' }] },
  barOuter: {
    backgroundColor: colors.hpBack,
    borderColor: '#edb75f',
    borderWidth: 2,
    boxShadow: '0px 0px 0px 1.5px #180f14',
    overflow: 'hidden',
  },
  barAbs: { position: 'absolute', left: 0, top: 0 },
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
  bannerBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#ffdfa5',
    borderWidth: 2,
    borderColor: '#170f14',
  },
  bannerBtnPrimary: { backgroundColor: colors.gold },
  bannerBtnText: { color: '#170f14', fontFamily: 'Bree', fontSize: 15 },
  floater: { position: 'absolute', width: 140, alignItems: 'center' },
  floaterText: {
    fontFamily: 'Bree',
    textShadowColor: '#000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 1,
  },
  bannerWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: '6%',
  },
  banner: {
    backgroundColor: '#432136',
    boxShadow: '0px 0px 0px 3px #1e1218, 0px 5px 0px 3px #130a10',
    borderWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 10,
    alignItems: 'center',
  },
  bannerText: { fontSize: 38, fontFamily: 'Bree', letterSpacing: 4 },
  bannerSub: {
    color: colors.text,
    fontSize: 13,
    marginTop: 2,
    fontStyle: 'italic',
  },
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
  ability: {
    flex: 1,
    borderRadius: 9,
    borderWidth: 3,
    backgroundColor: colors.panelLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0px 2px 0px 2px #160e16',
  },
  iconWell: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: '#21151d' },
  abilityName: {
    color: '#21151a',
    backgroundColor: '#ffe1a6',
    borderTopWidth: 2,
    borderColor: '#24131a',
    width: '100%',
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Bree',
    paddingBottom: 2,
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
