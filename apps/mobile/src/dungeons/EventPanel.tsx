import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { ENEMIES, eventMoment, eventResult, FIGHT_CHOICE, findLabel, travelLine, type DungeonRoom } from '@slightly-heroic/game-data';
import type { DungeonEventDto, HeroDto, SceneLogEntryDto } from '@slightly-heroic/shared';
import { Portrait } from '../combat/CombatHud';
import { BREE, C } from '../intro/palette';
import { ChoiceButton } from '../tavern/Scene';
import { Btn, enemyPortrait } from './ui';

const VIGNETTES: Record<string, ImageSourcePropType> = {
  unblessed_grave: require('../../assets/ui/dungeon/event_unblessed_grave.png'),
  employment_agency: require('../../assets/ui/dungeon/event_employment_agency.png'),
  ghost_lease: require('../../assets/ui/dungeon/event_ghost_lease.png'),
  retirement_party: require('../../assets/ui/dungeon/event_retirement_party.png'),
  gerald_burial_goods: require('../../assets/ui/dungeon/event_gerald_burial_goods.png'),
  lost_property: require('../../assets/ui/dungeon/event_lost_property.png'),
  toll_bridge: require('../../assets/ui/dungeon/event_toll_bridge.png'),
  witch_cottage: require('../../assets/ui/dungeon/event_witch_cottage.png'),
  fairy_ring: require('../../assets/ui/dungeon/event_fairy_ring.png'),
  bandit_camp: require('../../assets/ui/dungeon/event_bandit_camp.png'),
  forest_outlet: require('../../assets/ui/dungeon/event_forest_outlet.png'),
  lost_inspector: require('../../assets/ui/dungeon/event_lost_inspector.png'),
  payroll: require('../../assets/ui/dungeon/event_payroll.png'),
  merchant: require('../../assets/ui/dungeon/event_merchant.png'),
  mimic: require('../../assets/ui/dungeon/event_mimic.png'),
  sleeping_guard: require('../../assets/ui/dungeon/event_sleeping_guard.png'),
  fountain: require('../../assets/ui/dungeon/event_fountain.png'),
  compensation: require('../../assets/ui/dungeon/event_compensation.png'),
};

/** Fill in the hero's name and pronouns. */
function say(text: string, hero: HeroDto | null): string {
  return hero ? travelLine(text, { name: hero.name, gender: hero.look.gender }) : text;
}

/** What a choice led to, stamped with whether it worked. */
export function EventOutcome({ room, entry, hero, gold }: { room: DungeonRoom; entry: SceneLogEntryDto; hero: HeroDto | null; gold: number }) {
  const result = eventResult(room, entry);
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
        {result.buff && <Text style={styles.found}>{`  ✨ ${result.buff.label}`}</Text>}
      </Text>
    </Animated.View>
  );
}

/**
 * An event room (room 8): what happened last, the moment, and the choices with the hero's odds or
 * price. Where there's someone to fight, drawing your weapon is always there; once it comes to
 * blows, the panel offers the fight.
 */
export function EventPanel({
  room,
  event,
  hero,
  busy,
  onChoose,
  onFight,
}: {
  room: DungeonRoom;
  event: DungeonEventDto;
  hero: HeroDto | null;
  busy: boolean;
  onChoose: (choice: string) => void;
  onFight: () => void;
}) {
  const last = event.log[event.log.length - 1];
  const moment = event.moment ? eventMoment(room, event.moment) : null;
  const offered = new Map(event.choices.map((c) => [c.id, c]));
  const speaker = room.event?.speaker;
  const portrait = speaker ? enemyPortrait(speaker) : undefined;

  return (
    <View style={styles.root}>
      {last && <EventOutcome key={event.log.length} room={room} entry={last} hero={hero} gold={event.gold} />}
      {moment ? (
        <>
          <Animated.View key={moment.id} entering={FadeIn.duration(300).delay(last ? 250 : 0)} style={styles.speech}>
            {VIGNETTES[room.id] ? (
              <Image source={VIGNETTES[room.id]} style={{ width: 76, height: 76, borderRadius: 10 }} />
            ) : moment.speaker === 'foe' && portrait ? (
              <View accessibilityLabel={ENEMIES[speaker!].name}>
                <Portrait source={portrait} size={56} />
              </View>
            ) : (
              <Text style={styles.place}>⛏️</Text>
            )}
            <Text style={[styles.words, moment.speaker === 'narrator' && styles.narration]}>{say(moment.text, hero)}</Text>
          </Animated.View>
          <View style={styles.choices}>
            {moment.choices
              .filter((c) => offered.has(c.id))
              .map((c, i) => (
                <ChoiceButton key={`${moment.id}:${c.id}`} choice={c} offer={offered.get(c.id)} busy={busy} index={i} onPress={() => onChoose(c.id)} />
              ))}
          </View>
          {offered.has(FIGHT_CHOICE) && (
            <View style={styles.weapon}>
              <Btn label="⚔ Draw your weapon" disabled={busy} onPress={() => onChoose(FIGHT_CHOICE)} />
            </View>
          )}
        </>
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={styles.words}>It has come to blows.</Text>
          <View style={styles.weapon}>
            <Btn label="⚔ Fight" primary disabled={busy} onPress={onFight} />
          </View>
        </View>
      )}
      {(event.found.gold > 0 || event.found.gearChance > 0) && (
        <Text style={styles.foundSoFar}>
          Found so far: {[event.found.gold > 0 ? `${event.found.gold} gold` : null, event.found.gearChance > 0 ? 'a better chance of gear' : null].filter(Boolean).join(', ')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  outcome: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: '#5a3a2214' },
  stamp: { fontFamily: BREE, fontSize: 12, fontStyle: 'normal', color: '#fff8e6' },
  stampYes: { backgroundColor: '#3f7d2c' },
  stampNo: { backgroundColor: '#a33a2a' },
  outcomeText: { fontFamily: BREE, fontSize: 13.5, lineHeight: 19, color: C.ink, fontStyle: 'italic' },
  found: { fontFamily: BREE, fontSize: 13, fontStyle: 'normal', color: '#8a5a06' },
  speech: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  place: { width: 56, fontSize: 36, textAlign: 'center' },
  words: { flex: 1, fontFamily: BREE, fontSize: 15, lineHeight: 20, color: C.ink },
  narration: { fontStyle: 'italic', color: '#4b3523' },
  choices: { gap: 5 },
  weapon: { flexDirection: 'row', justifyContent: 'center' },
  foundSoFar: { fontFamily: BREE, fontSize: 13, color: '#8a5a06', textAlign: 'center' },
});
