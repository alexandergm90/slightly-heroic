import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { DUNGEON_BY_KEY, dungeonRoom, eventResult } from '@slightly-heroic/game-data';
import { secret } from '../../../api/storage';
import { NineSlice } from '../../../combat/NineSlice';
import { EventPanel } from '../../../dungeons/EventPanel';
import { dungeonIcons } from '../../../dungeons/icons';
import { Banner, EncountersTab, LootPick, LootTab, OverviewTab, Panel, Tabs, type DungeonTab } from '../../../dungeons/Overview';
import { RoomResult } from '../../../dungeons/RoomResult';
import { AbandonDialog, EncounterCard, RunTrack } from '../../../dungeons/RunView';
import { KeyBar, liveKeys } from '../../../dungeons/ui';
import { useGameInsets } from '../../../game/insets';
import { Page, Para } from '../../../game/Page';
import { BREE, C, onGoldShadow } from '../../../intro/palette';
import { useDungeons } from '../../../stores/dungeonStore';
import { useHero } from '../../../stores/heroStore';

/** Shown once: what leaving and abandoning mean. */
const HINT_KEY = 'sh.dungeonRunHint';

/**
 * One dungeon (docs/dungeon-spec.md §7). Before a run: the banner and three tabs (overview,
 * encounters, loot) with Enter pinned at the bottom. During one: the next encounter up front, the
 * run's track under it, and giving up tucked away behind a confirmation.
 */
export default function DungeonScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const def = DUNGEON_BY_KEY[key ?? ''];
  const hero = useHero((s) => s.hero);
  const insets = useGameInsets();
  const items = useHero((s) => s.items);
  const d = useDungeons((s) => s.dungeons);
  const busy = useDungeons((s) => s.busy);
  const error = useDungeons((s) => s.error);
  const result = useDungeons((s) => s.result);
  const { enter, choose, abandon, dismissResult, clearError } = useDungeons.getState();
  const [tab, setTab] = useState<DungeonTab>('overview');
  const [pick, setPick] = useState<string | null>(null);
  const [abandoning, setAbandoning] = useState(false);
  const [hint, setHint] = useState(false);
  // Waits for the hero (opening this page directly loads the hero first).
  const heroId = hero?.id;
  useFocusEffect(
    useCallback(() => {
      if (heroId) {
        void useDungeons.getState().load(true);
        void useHero.getState().loadInventory();
      }
      setAbandoning(false);
    }, [heroId]),
  );
  const back = () => (router.canGoBack() ? router.back() : router.replace('/world'));
  const card = d?.dungeons.find((c) => c.key === key);
  const run = d?.run ?? null;
  const here = def && run?.dungeon === def.key ? run : null;
  // The leave-and-retry note, once ever.
  const inRun = !!here;
  useEffect(() => {
    if (!inRun) return;
    void secret.get(HINT_KEY).then((seen) => {
      if (seen) return;
      setHint(true);
      void secret.set(HINT_KEY, '1');
    });
  }, [inRun]);

  if (!def || !card || !d) {
    return (
      <Page title="Dungeon" onBack={back}>
        <Para>{d ? 'This dungeon wandered off.' : 'Lighting the torches…'}</Para>
      </Page>
    );
  }

  const room = here?.rooms[here.room];
  const roomDef = room ? dungeonRoom(def, room.id) : undefined;
  const elsewhere = run && !here ? d.dungeons.find((c) => c.key === run.dungeon) : null;
  const keys = liveKeys(d.keys);
  // The free intro run is the Mine's (dungeons with an intro boss): elsewhere a key is needed.
  const free = d.introFree && !!def.introBoss;
  const canEnter = card.playable && !card.locked && !run && (free || keys.value > 0);
  const fight = () => router.push({ pathname: '/combat', params: { dungeon: def.key } });
  // The room a result is about (the run has moved on by then), and an event's last words.
  const doneRoom = result?.dungeons.run ? result.dungeons.run.rooms[result.dungeons.run.room - 1] : undefined;
  const doneDef = doneRoom ? dungeonRoom(def, doneRoom.id) : undefined;
  const ending = result?.ending && doneDef ? eventResult(doneDef, result.ending)?.text : undefined;
  const title = def.name.replace(/^The /, '');

  const errorLine = error ? (
    <Text style={styles.error} onPress={clearError}>
      {error}
    </Text>
  ) : null;

  const enterBar = (
    <View style={styles.enterBar}>
      <Pressable
        accessibilityRole="button"
        disabled={!canEnter || busy}
        onPress={() => void enter(def.key)}
        style={({ pressed }) => [styles.enterBtn, (!canEnter || busy) && { opacity: 0.55 }, pressed && { transform: [{ translateY: 2 }] }]}
      >
        <NineSlice name="cc_begin" />
        <Text style={styles.enterText}>{card.locked ? `Opens at level ${card.unlockLevel}` : 'Enter dungeon'}</Text>
        {!card.locked && (
          <View style={styles.cost}>
            {free ? (
              <Text style={styles.costText}>free first run</Text>
            ) : (
              <>
                <Image source={dungeonIcons.icon_key} style={{ width: 20, height: 20 }} />
                <Text style={styles.costText}>1</Text>
              </>
            )}
          </View>
        )}
      </Pressable>
      {elsewhere ? (
        <Text style={styles.enterNote}>You are still in {elsewhere.name}. Finish or abandon that run first.</Text>
      ) : !run && !free && keys.value === 0 ? (
        <Text style={styles.enterNote}>Out of keys. One comes back every two hours.</Text>
      ) : free && !card.locked ? (
        <Text style={styles.enterNote}>Your first run is short and easy: five rooms, no key.</Text>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      {here && room ? (
        <Page title={title} onBack={back} bare>
          {errorLine}
          <EncounterCard def={def} run={here} busy={busy} onFight={fight}>
            {here.event && roomDef ? <EventPanel room={roomDef} event={here.event} hero={hero} busy={busy} onChoose={(c) => void choose(c)} onFight={fight} /> : undefined}
          </EncounterCard>
          {here.buffs.length > 0 && <Text style={styles.buffs}>✨ {here.buffs.map((b) => `${b.label} (${b.summary})`).join(' · ')}</Text>}
          {here.flags.length > 0 && <Text style={styles.buffs}>📜 {here.flags.map((f) => f.label).join(' · ')}</Text>}
          {hint && (
            <Panel>
              <Text style={styles.hint}>
                Leave whenever you like: your place is kept. {here.retriesLeft ? 'You have one free retry if a fight goes wrong.' : 'No retries left: the next defeat ends the run.'}
              </Text>
            </Panel>
          )}
          <View style={styles.trackHead}>
            <Text style={styles.trackTitle}>The way down</Text>
            <Text style={styles.trackMeta}>
              {here.intro ? 'First run · ' : ''}
              {here.retriesLeft ? '1 retry left' : 'no retries left'}
            </Text>
          </View>
          <RunTrack def={def} run={here} />
          <View style={styles.runActions}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/hero')} style={styles.gearBtn}>
              <NineSlice name="btn_menu" />
              <Text style={styles.gearText}>Change gear</Text>
            </Pressable>
          </View>
          <Text style={styles.abandonLink} accessibilityRole="button" onPress={() => setAbandoning(true)}>
            Give up this run…
          </Text>
        </Page>
      ) : (
        <Page title={title} onBack={back} bare footer={card.playable ? enterBar : undefined} sticky={card.playable ? [2] : undefined}>
          {/* Children by position: the tab bar (index 2) sticks to the top once the banner scrolls away. */}
          <Banner def={def} />
          <KeyBar keys={d.keys} introFree={free} />
          {card.playable ? <Tabs tab={tab} onTab={setTab} /> : <View />}
          {errorLine}
          {card.playable ? (
            <>
              {tab === 'overview' && <OverviewTab def={def} card={card} hero={hero} />}
              {tab === 'encounters' && <EncountersTab def={def} />}
              {tab === 'loot' && <LootTab def={def} card={card} heroClass={hero?.look.cls ?? null} onPick={setPick} />}
            </>
          ) : (
            <Panel>
              <Text style={styles.hint}>{def.blurb}</Text>
              <Text style={styles.hint}>Still being dug out. Come back when the dust settles.</Text>
            </Panel>
          )}
        </Page>
      )}

      {pick && <LootPick def={def} card={card} hero={hero} items={items} itemId={pick} insets={insets} onClose={() => setPick(null)} />}
      {abandoning && here && (
        <AbandonDialog
          name={def.name}
          busy={busy}
          onClose={() => setAbandoning(false)}
          onAbandon={() => void abandon().then(() => setAbandoning(false))}
        />
      )}
      {result && (
        <RoomResult
          result={result}
          insets={insets}
          title={doneRoom?.name ?? def.name}
          dungeon={def.key}
          ending={ending}
          nextIsEvent={result.dungeons.run?.rooms[result.dungeons.run.room]?.kind === 'event'}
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

const styles = StyleSheet.create({
  error: { fontFamily: BREE, fontSize: 14, color: '#ff9974', textAlign: 'center' },
  buffs: { fontFamily: BREE, fontSize: 13.5, color: '#f3d27a', textAlign: 'center' },
  hint: { fontFamily: BREE, fontSize: 14, lineHeight: 20, color: C.inkSoft, textAlign: 'center' },
  trackHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4, marginTop: 4 },
  trackTitle: { fontFamily: BREE, fontSize: 18, color: C.cream },
  trackMeta: { fontFamily: BREE, fontSize: 13, color: '#d9c7a3' },
  runActions: { flexDirection: 'row', justifyContent: 'center' },
  gearBtn: { height: 44, width: 180, alignItems: 'center', justifyContent: 'center' },
  gearText: { fontFamily: BREE, fontSize: 16, color: C.ink },
  abandonLink: { fontFamily: BREE, fontSize: 13.5, color: '#c9a98a', textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
  enterBar: { gap: 4, paddingTop: 2 },
  enterBtn: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  enterText: { fontFamily: BREE, fontSize: 21, color: C.onGold, ...onGoldShadow },
  cost: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: '#3a210f40' },
  costText: { fontFamily: BREE, fontSize: 14, color: C.onGold },
  enterNote: { fontFamily: BREE, fontSize: 12.5, color: '#d9c7a3', textAlign: 'center' },
});
