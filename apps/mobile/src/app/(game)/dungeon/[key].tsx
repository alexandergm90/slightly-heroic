import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { DUNGEON_BY_KEY, dungeonCollection, ITEMS, RARITY_INFO, runLevel } from '@slightly-heroic/game-data';
import { Portrait } from '../../../combat/CombatHud';
import { NineSlice } from '../../../combat/NineSlice';
import { RoomResult } from '../../../dungeons/RoomResult';
import { bossKey, Btn, DUNGEON_ART, EnemyStrip, enemyPortrait, KeyBar, liveKeys, LootGrid, RoomList } from '../../../dungeons/ui';
import { Page, Para, Section } from '../../../game/Page';
import { BREE, C } from '../../../intro/palette';
import { useDungeons } from '../../../stores/dungeonStore';
import { useHero } from '../../../stores/heroStore';

const ART_H = 160;

/**
 * One dungeon: the overview before a run (boss, level, enemies, the loot collection, Enter) and
 * the progression during one (the room track, Fight / Open, Abandon). docs/dungeon-spec.md §7.
 */
export default function DungeonScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const def = DUNGEON_BY_KEY[key ?? ''];
  const hero = useHero((s) => s.hero);
  const d = useDungeons((s) => s.dungeons);
  const busy = useDungeons((s) => s.busy);
  const error = useDungeons((s) => s.error);
  const result = useDungeons((s) => s.result);
  const { enter, open, abandon, dismissResult, clearError } = useDungeons.getState();
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);
  // Waits for the hero (opening this page directly loads the hero first).
  const heroId = hero?.id;
  useFocusEffect(
    useCallback(() => {
      if (heroId) void useDungeons.getState().load(true);
      setConfirmAbandon(false);
    }, [heroId]),
  );
  const back = () => (router.canGoBack() ? router.back() : router.replace('/world'));
  const card = d?.dungeons.find((c) => c.key === key);
  if (!def || !card) {
    return (
      <Page title="Dungeon" onBack={back}>
        <Para>{d ? 'This dungeon wandered off.' : 'Lighting the torches…'}</Para>
      </Page>
    );
  }

  const run = d!.run;
  const here = run?.dungeon === def.key ? run : null;
  const elsewhere = run && !here ? d!.dungeons.find((c) => c.key === run.dungeon) : null;
  const room = here?.rooms[here.room];
  const keys = liveKeys(d!.keys);
  const canEnter = card.playable && !card.locked && !run && (d!.introFree || keys.value > 0);
  const boss = bossKey(def.key);
  const portrait = boss ? enemyPortrait(boss) : undefined;
  const fight = () => router.push({ pathname: '/combat', params: { dungeon: def.key } });

  const header = (
    <View style={styles.art}>
      {DUNGEON_ART[def.key] ? (
        <Image source={DUNGEON_ART[def.key]} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <Text style={styles.emoji}>{def.emoji}</Text>
      )}
      <View style={styles.artShade} />
      {portrait && (
        <View style={styles.boss}>
          <Portrait source={portrait} size={104} />
        </View>
      )}
      <View style={styles.artText}>
        <Text style={styles.bossLabel}>Boss</Text>
        <Text style={styles.bossName}>{def.bossName}</Text>
        <Text style={styles.artLine}>
          Lv {def.levels[0]}–{def.levels[1]} · {def.enemyFamily}
        </Text>
      </View>
      <View style={styles.artFrame} pointerEvents="none" />
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Page title={def.name.replace(/^The /, '')} onBack={back} header={header}>
        <KeyBar keys={d!.keys} introFree={d!.introFree} />
        <Para>{def.blurb}</Para>

        {error && (
          <Text style={styles.error} onPress={clearError}>
            {error}
          </Text>
        )}

        {here && room ? (
          <>
            <Section>
              Room {here.room + 1} of {here.rooms.length}
              {here.intro ? ' · first run' : ''} · {here.retriesLeft ? '1 free retry' : 'no retries left'}
            </Section>
            <View style={styles.buttons}>
              {room.kind === 'treasure' ? (
                <Btn label="🎁 Open the chest" primary disabled={busy} onPress={() => void open()} />
              ) : (
                <Btn label={room.kind === 'boss' ? '⚔ Face the boss' : '⚔ Fight'} primary disabled={busy} onPress={fight} />
              )}
            </View>
            <View style={styles.buttons}>
              <Btn label="Change gear" onPress={() => router.push('/hero')} />
              <Btn
                label={confirmAbandon ? 'Tap again: give up' : 'Abandon run'}
                disabled={busy}
                onPress={() => (confirmAbandon ? void abandon().then(() => setConfirmAbandon(false)) : setConfirmAbandon(true))}
              />
            </View>
            <Text style={styles.small}>Leaving keeps your place. Abandoning ends the run, and the key stays spent.</Text>
            <RoomList rooms={here.rooms} current={here.room} />
          </>
        ) : (
          <>
            <View style={styles.facts}>
              <Fact label="Your run level" value={card.locked ? '—' : String(runLevel(def, hero?.level ?? 1))} />
              <Fact label="Cleared" value={`${card.clears}×`} />
              <Fact label="Boss chest" value={card.chestReady ? 'Ready 🎁' : 'Tomorrow'} />
            </View>
            {card.playable && (
              <>
                <View style={styles.buttons}>
                  <Btn
                    label={card.locked ? `Opens at level ${card.unlockLevel}` : d!.introFree ? 'Enter · free first run' : `Enter · 🗝️ 1`}
                    primary
                    disabled={!canEnter || busy}
                    onPress={() => void enter(def.key)}
                  />
                </View>
                {elsewhere && <Text style={styles.small}>You are still in {elsewhere.name}. Finish or abandon that run first.</Text>}
                {!run && !d!.introFree && keys.value === 0 && <Text style={styles.small}>Out of keys. One comes back every two hours.</Text>}
                {d!.introFree && !card.locked && <Text style={styles.small}>Your first run is a short one: five rooms, and it costs no key.</Text>}
              </>
            )}
            {!card.playable && <Para>Still being dug out. Come back when the dust settles.</Para>}
          </>
        )}

        {card.playable && (
          <>
            <Section>Who lives here</Section>
            <EnemyStrip dungeon={def.key} />
            <Section>
              Loot collection · {card.loot.found.length}/{card.loot.total}
            </Section>
            <LootGrid items={dungeonCollection(def)} found={card.loot.found} onPick={setPeek} />
            {peek && ITEMS[peek] && (
              <View style={styles.peek}>
                <NineSlice name="cc_label" />
                <Text style={[styles.peekName, { color: RARITY_INFO[ITEMS[peek]!.rarity].color }]} onPress={() => setPeek(null)}>
                  {ITEMS[peek]!.name}
                </Text>
                <Text style={styles.peekText}>{ITEMS[peek]!.description}</Text>
              </View>
            )}
          </>
        )}
      </Page>
      {result && (
        <RoomResult
          result={result}
          title={result.dungeons.run?.rooms[result.dungeons.run.room - 1]?.name ?? 'Treasure'}
          onFight={() => {
            dismissResult();
            fight();
          }}
          onDungeon={dismissResult}
          onGear={() => {
            dismissResult();
            router.push('/hero');
          }}
        />
      )}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factValue}>{value}</Text>
      <Text style={styles.factLabel}>{label}</Text>
    </View>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } };

const styles = StyleSheet.create({
  art: { height: ART_H, borderRadius: 12, overflow: 'hidden', backgroundColor: '#2c1f17', justifyContent: 'flex-end' },
  emoji: { position: 'absolute', right: 30, top: 20, fontSize: 90, opacity: 0.6 },
  artShade: { ...StyleSheet.absoluteFill, backgroundColor: '#120b0866' },
  boss: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
  artText: { padding: 12, maxWidth: '62%' },
  bossLabel: { fontFamily: BREE, fontSize: 12, color: C.gold, textTransform: 'uppercase', letterSpacing: 1, ...shadow },
  bossName: { fontFamily: BREE, fontSize: 21, color: C.cream, ...shadow },
  artLine: { fontFamily: BREE, fontSize: 13, color: '#f3e4c2', ...shadow },
  artFrame: { ...StyleSheet.absoluteFill, borderRadius: 12, borderWidth: 3, borderColor: C.ink },
  error: { fontFamily: BREE, fontSize: 14, color: '#a2321b', textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
  small: { fontFamily: BREE, fontSize: 12.5, color: C.muted, textAlign: 'center', fontStyle: 'italic' },
  facts: { flexDirection: 'row', justifyContent: 'space-around' },
  fact: { alignItems: 'center' },
  factValue: { fontFamily: BREE, fontSize: 18, color: C.ink },
  factLabel: { fontFamily: BREE, fontSize: 11.5, color: C.muted, textTransform: 'uppercase' },
  peek: { padding: 12, gap: 2 },
  peekName: { fontFamily: BREE, fontSize: 15 },
  peekText: { fontFamily: BREE, fontSize: 13, color: C.inkSoft },
});
