import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import {
  ATTRIBUTE_INFO,
  ENEMIES,
  choiceHints,
  findLabel,
  loggedResult,
  sceneMoment,
  TEMPLATE_BY_ID,
  travelLine,
  type ChoiceHint,
  type SceneChoice,
} from '@slightly-heroic/game-data';
import type { ActiveAdventureDto, HeroDto, SceneChoiceDto, SceneLogEntryDto } from '@slightly-heroic/shared';
import { GOLD_ICON } from '../gear/art';
import { BREE, C } from '../intro/palette';
import { ENEMY_PORTRAIT, ROAD_ART } from './art';

const fillImage = { width: '100%', height: '100%' } as const;

/** A scene still under way (talking, or exploring): it hasn't come to a fight or an ending. */
export function talking(a: ActiveAdventureDto): boolean {
  return a.kind !== 'combat' && !!a.scene?.moment;
}

/** Fill in the hero's name and pronouns. */
function say(text: string, hero: HeroDto | null): string {
  return hero ? travelLine(text, { name: hero.name, gender: hero.look.gender }) : text;
}

/** Green for likely, amber for a gamble, red for a long shot. */
function oddsColor(chance: number): string {
  return chance >= 0.7 ? '#3f7d2c' : chance >= 0.4 ? '#a8730f' : '#a33a2a';
}

/** What the last choice led to, with a stamp saying whether it worked. */
export function SceneOutcome({ templateId, entry, hero, gold }: { templateId: string; entry: SceneLogEntryDto; hero: HeroDto | null; gold: number }) {
  const result = loggedResult(templateId, entry.moment, entry.choice, entry.success);
  if (!result) return null;
  const found = result.find ? findLabel(result.find, gold) : null;
  return (
    <Animated.View entering={FadeInDown.duration(320)} style={styles.outcome}>
      <Text style={styles.outcomeText}>
        {entry.success !== null && (
          <Text style={[styles.stamp, entry.success ? styles.stampYes : styles.stampNo]}>{entry.success ? ' ✓ It worked ' : ' ✗ It did not work '}</Text>
        )}
        {entry.success !== null ? '  ' : ''}
        {say(result.text, hero)}
        {found && <Text style={styles.found}>{`  Found: ${found}`}</Text>}
      </Text>
    </Animated.View>
  );
}

/**
 * A scene on arrival (a negotiation or an exploration): what happened last, who's talking (or where
 * you are) and what they say, then the choices with the hero's odds (or the price). Drawing your weapon is always there, in the footer (SceneActions).
 */
export function ScenePanel({
  active,
  hero,
  busy,
  onChoose,
}: {
  active: ActiveAdventureDto;
  hero: HeroDto | null;
  busy: boolean;
  onChoose: (choiceId: string) => void;
}) {
  const t = TEMPLATE_BY_ID[active.templateId];
  const scene = active.scene;
  const moment = sceneMoment(active.templateId, scene?.moment);
  if (!t || !scene || !moment) return null;
  const last = scene.log[scene.log.length - 1];
  const foe = t.enemies[0]!;
  const offered = new Map(scene.choices.map((c) => [c.id, c]));
  return (
    <View style={styles.root}>
      {last && <SceneOutcome key={scene.log.length} templateId={active.templateId} entry={last} hero={hero} gold={active.rewards.gold} />}
      <Animated.View key={moment.id} entering={FadeIn.duration(300).delay(last ? 250 : 0)} style={styles.speech}>
        {moment.speaker === 'foe' ? (
          <View style={styles.portrait} accessibilityLabel={ENEMIES[foe].name}>
            {ENEMY_PORTRAIT[foe] && <Image source={ENEMY_PORTRAIT[foe]} style={fillImage} resizeMode="contain" />}
          </View>
        ) : (
          // The narrator speaks for the place.
          ROAD_ART[t.location] && <Image source={ROAD_ART[t.location]!.icon} style={styles.place} resizeMode="contain" />
        )}
        <Text style={[styles.words, moment.speaker === 'narrator' && styles.narration]}>{say(moment.text, hero)}</Text>
      </Animated.View>
      <View style={styles.choices}>
        {/* Only what's still open: a choice that failed and led back here is gone. */}
        {moment.choices.filter((c) => offered.has(c.id)).map((c, i) => (
          <ChoiceButton key={`${moment.id}:${c.id}`} choice={c} offer={offered.get(c.id)} busy={busy} index={i} onPress={() => onChoose(c.id)} />
        ))}
      </View>
    </View>
  );
}

export function ChoiceButton({ choice, offer, busy, index, onPress }: { choice: SceneChoice; offer?: SceneChoiceDto; busy: boolean; index: number; onPress: () => void }) {
  const price = offer?.price ?? 0;
  const short = !!offer && !offer.affordable;
  const chance = offer?.chance ?? null;
  const stat = choice.check ? ATTRIBUTE_INFO[choice.check.stat].short : null;
  const odds = chance === null ? '' : `, ${stat} check, ${Math.round(chance * 100)} percent`;
  // Hints at what's in it (the safe choice says so on its badge instead).
  const hints = choiceHints(choice).filter((h) => h !== 'safe');
  return (
    <Animated.View entering={FadeInDown.delay(300 + index * 70).duration(260)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${choice.label}${odds}${price ? `, costs ${price} gold${short ? ', not enough gold' : ''}` : ''}${chance === null && !price ? ', safe' : ''}${hints.map((h) => `, ${HINTS[h].say}`).join('')}`}
        disabled={busy || short}
        onPress={onPress}
        style={({ pressed }) => [styles.choice, short && { opacity: 0.5 }, pressed && { transform: [{ translateY: 1 }], backgroundColor: '#f3e2bd' }]}
      >
        <Text style={styles.choiceText}>
          {choice.label}
          {hints.length > 0 && <Text style={styles.hints}>{`  ${hints.map((h) => HINTS[h].icon).join(' ')}`}</Text>}
        </Text>
        {chance !== null && stat ? (
          <View style={[styles.odds, { borderColor: oddsColor(chance) }]}>
            <Text style={styles.oddsStat}>{stat}</Text>
            <Text style={[styles.oddsValue, { color: oddsColor(chance) }]}>{Math.round(chance * 100)}%</Text>
          </View>
        ) : price > 0 ? (
          <View style={[styles.odds, { borderColor: short ? '#a33a2a' : '#9a650e' }]}>
            <Image source={GOLD_ICON} style={styles.coin} />
            <Text style={[styles.oddsValue, { color: short ? '#a33a2a' : '#9a650e' }]}>{price}</Text>
          </View>
        ) : (
          <View style={[styles.odds, { borderColor: '#3f7d2c' }]}>
            <Text style={[styles.oddsValue, { color: '#3f7d2c' }]}>✓ Safe</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const HINTS: Record<Exclude<ChoiceHint, 'safe'>, { icon: string; say: string }> = {
  bonus: { icon: '⭐', say: 'pays extra' },
  gold: { icon: '🪙', say: 'might find gold' },
  gear: { icon: '🎁', say: 'might find treasure' },
  fight: { icon: '⚔️', say: 'risk of a fight' },
};

const styles = StyleSheet.create({
  root: { gap: 6 },
  outcome: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: '#5a3a2214' },
  stamp: { fontFamily: BREE, fontSize: 12, fontStyle: 'normal', color: '#fff8e6' },
  stampYes: { backgroundColor: '#3f7d2c' },
  stampNo: { backgroundColor: '#a33a2a' },
  outcomeText: { fontFamily: BREE, fontSize: 13.5, lineHeight: 19, color: C.ink, fontStyle: 'italic' },
  found: { fontFamily: BREE, fontSize: 13, fontStyle: 'normal', color: '#8a5a06' },
  place: { width: 50, height: 50 },
  speech: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  portrait: { width: 50, height: 50, borderRadius: 25, overflow: 'hidden', backgroundColor: '#5a3a2222', borderWidth: 2, borderColor: '#7a5532' },
  words: { flex: 1, fontFamily: BREE, fontSize: 15, lineHeight: 20, color: C.ink },
  narration: { fontStyle: 'italic', color: '#4b3523' },
  choices: { gap: 5 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 38,
    paddingVertical: 4,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#8a6239',
    backgroundColor: '#fbf0d6',
  },
  choiceText: { flex: 1, fontFamily: BREE, fontSize: 14.5, color: C.ink },
  hints: { fontSize: 12, letterSpacing: 1 },
  odds: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 64, justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 8, borderWidth: 1.5, backgroundColor: '#fffaf0' },
  oddsStat: { fontFamily: BREE, fontSize: 11, color: C.muted },
  oddsValue: { fontFamily: BREE, fontSize: 15 },
  coin: { width: 16, height: 16 },
});
