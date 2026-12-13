import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BARKEEP_LINES, canAfford, fatigueStage, TEMPLATE_BY_ID, type BarkeepContext, type BarkeepLine } from '@slightly-heroic/game-data';
import type { OwnedItemDto, TavernDto } from '@slightly-heroic/shared';
import { ItemSheet } from '../gear/ItemSheet';
import { talking } from './Scene';
import { NineSlice } from '../combat/NineSlice';
import { useGameInsets, useGameWidth } from '../game/insets';
import { useToast } from '../game/toast';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { useHero } from '../stores/heroStore';
import { serverNow, useTavern, type LastOutcome } from '../stores/tavernStore';
import { AdventureOutcome, OutcomeActions, OutcomeRibbon } from './AdventureOutcome';
import { OfferCard, RoadCard } from './cards';
import { FatigueBar, useFatigue } from './fatigue';
import { Lounge } from './Lounge';
import { GiverOnStage, QuestDetails, StartButton } from './QuestDetails';
import { useServerClock } from './clock';
import { TavernStage, type StageSpot } from './TavernStage';
import { hudArt } from '../game/GameChrome';
import { TravelActions, TravelPanel, TravelScene, useTravelLines } from './Travel';

const SIDE = 10;
const PANEL_PAD = 16;
const LINE_MS = 7000;

/**
 * The Tipsy Hen (docs/tavern-spec.md, section 11): the tavern up top with Gunther and the hero,
 * the fatigue meter, then the three people asking for help. Picking one swaps in its details; the
 * adventure under way sits on top of the list with its countdown.
 */
export function TipsyHen() {
  const hero = useHero((s) => s.hero);
  const tavern = useTavern((s) => (s.heroId === hero?.id ? s.tavern : null));
  const status = useTavern((s) => s.status);
  const busy = useTavern((s) => s.busy);
  const error = useTavern((s) => s.error);
  const last = useTavern((s) => s.last);
  const result = useTavern((s) => (s.heroId === hero?.id ? s.result : null));
  const { load, accept, reroll, retreat, meal, choose, clearError, dismissResult } = useTavern.getState();
  const fight = () => router.push({ pathname: '/combat', params: { adventure: '1' } });
  const toast = useToast((s) => s.show);
  const insets = useGameInsets();
  const gameW = useGameWidth();
  const { height } = useWindowDimensions();
  const [w, setW] = useState(gameW);
  const [openId, setOpenId] = useState<string | null>(null);
  /** The hero lounge (stew, rest, other heroes) is open in the panel. */
  const [lounge, setLounge] = useState(false);
  /** What else there is to do in the room, as markers on the scenery. */
  const spots = useMemo<StageSpot[]>(
    () => [
      {
        key: 'lounge',
        label: 'Hero lounge',
        at: [1130, 930],
        icon: hudArt.hero,
        onPress: () => {
          setOpenId(null);
          setLounge(true);
        },
      },
    ],
    [],
  );
  /** The travel view is open (over the list) while an adventure runs. */
  const [onRoad, setOnRoad] = useState(false);
  /** A dropped item open in the item sheet, over the whole screen (not inside the result panel). */
  const [inspect, setInspect] = useState<OwnedItemDto | null>(null);
  // With an adventure under way, coming back to the Tipsy Hen (from changing gear, from town) goes
  // straight back to the road: the trip, or the foes waiting on arrival.
  const activeId = useTavern((s) => (s.heroId === hero?.id ? (s.tavern?.active?.id ?? null) : null));
  useFocusEffect(
    useCallback(() => {
      if (activeId) setOnRoad(true);
    }, [activeId]),
  );

  useEffect(() => {
    void load(true);
  }, [load, hero?.id]);
  useEffect(() => {
    if (!error) return;
    toast(error);
    clearError();
  }, [error, toast, clearError]);

  const now = useServerClock(!!tavern?.active);
  const active = tavern?.active ?? null;
  const arrived = !!active && now >= Date.parse(active.arrivesAt);
  const travelling = onRoad && !!active && !result;
  const trip = useTravelLines(travelling ? active : null, hero, now);
  const critterCue = useMemo(() => (trip.critter ? { key: trip.critter, id: trip.n } : null), [trip.critter, trip.n]);
  const open = tavern?.offers.find((o) => o.id === openId) ?? null;
  const fatigue = useFatigue(tavern);
  const inLounge = lounge && !open && !result && !travelling;

  // Gunther comments on whatever just happened.
  const context = barkeepContext(tavern, arrived, last, fatigue?.value ?? 0);
  const [line, pickLine] = useBarkeep(context);

  const avail = height - insets.top - insets.bottom;
  const fullStageH = Math.round(Math.max(200, Math.min(340, avail * 0.4)));
  // Quest details and results need the room more than the scenery does.
  // Details, results and scenes (talking, exploring) need the room more than the stage does.
  const stageH = open || result || (travelling && active && arrived && talking(active)) ? fullStageH - 46 : fullStageH;

  const start = async () => {
    if (!open) return;
    if (await accept(open.id)) {
      setOpenId(null);
      setOnRoad(true);
    }
  };
  // The meter opens the lounge, where the hero's condition and the ways to recover are.
  const explainFatigue = () => {
    setOpenId(null);
    setLounge(true);
  };

  return (
    <View style={styles.root} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={[styles.body, { paddingTop: insets.top, paddingBottom: insets.bottom + 6 }]}>
        {travelling && active ? (
          <TravelScene w={w} h={stageH} hero={hero} active={active} walking={!arrived} critterCue={critterCue} />
        ) : (
          <TavernStage w={w} h={stageH} hero={hero} line={open || result ? null : line} onGunther={pickLine} spots={spots} tired={fatigue ? fatigue.stage.key : 'fresh'} dim={!!open || !!result}>
            {result ? (
              <GiverOnStage
                giver={TEMPLATE_BY_ID[result.adventure.templateId]?.giver ?? ''}
                height={stageH}
                happy={result.fight.status === 'won'}
                ribbon={<OutcomeRibbon fight={result.fight} adventure={result.adventure} width={Math.min(250, w * 0.62)} />}
              />
            ) : open ? (
              <GiverOnStage giver={TEMPLATE_BY_ID[open.templateId]?.giver ?? ''} height={stageH} />
            ) : null}
          </TavernStage>
        )}

        {/* Only where it matters: choosing (not on the road, in the details or the result). */}
        {tavern?.unlocked && fatigue && !travelling && !open && !result && !inLounge && (
          <View style={styles.fatigue}>
            <FatigueBar fatigue={fatigue} onPress={explainFatigue} />
          </View>
        )}

        <View style={styles.panel}>
          <NineSlice name="sheet_parchment" />
          <View style={styles.wash} pointerEvents="none" />
          <ScrollView
            // A new key per view, so each one opens scrolled to the top.
            key={travelling ? 'road' : result ? 'result' : open ? `details:${open.id}` : inLounge ? 'lounge' : 'list'}
            style={{ flex: 1 }}
            contentContainerStyle={styles.content}
            // Some views run longer than the panel: show that there's more below.
            showsVerticalScrollIndicator
          >
            {!tavern ? (
              <Text style={styles.wait}>{status === 'error' ? "Can't reach the Tipsy Hen. The door is stuck." : 'Pushing open the door…'}</Text>
            ) : !tavern.unlocked ? (
              <Text style={styles.wait}>The Tipsy Hen opens its quest board at level {tavern.unlockLevel}.</Text>
            ) : travelling && active ? (
              <TravelPanel
                active={active}
                now={now}
                hero={hero}
                line={trip.text}
                busy={busy}
                onChoose={(c) => void choose(c)}
                onClose={() => setOnRoad(false)}
              />
            ) : result ? (
              <AdventureOutcome fight={result.fight} adventure={result.adventure} onInspect={setInspect} />
            ) : open && hero ? (
              <QuestDetails offer={open} heroLevel={hero.level} onClose={() => setOpenId(null)} />
            ) : inLounge && fatigue ? (
              <Lounge
                fatigue={fatigue}
                now={serverNow()}
                resetsAt={tavern.fatigue.resetsAt}
                busy={busy}
                onEat={() => void meal()}
                onSwitchHero={() => router.push('/heroes')}
                onClose={() => setLounge(false)}
              />
            ) : (
              <>
                {active && (
                  <RoadCard
                    active={active}
                    now={now}
                    busy={busy}
                    onPress={() => setOnRoad(true)}
                    onFight={fight}
                    onRetreat={() => void retreat()}
                  />
                )}
                {tavern.offers.map((o) => (
                  <OfferCard
                    key={o.id}
                    offer={o}
                    locked={!!active}
                    tooTired={!!fatigue && !canAfford(fatigue.value, o.tier)}
                    onPress={() => setOpenId(o.id)}
                  />
                ))}
                <Pressable
                  accessibilityRole="button"
                  disabled={busy || (!tavern.reroll.free && tavern.hero.gold < tavern.reroll.cost)}
                  onPress={() => void reroll()}
                  style={({ pressed }) => [
                    styles.reroll,
                    !tavern.reroll.free && tavern.hero.gold < tavern.reroll.cost && { opacity: 0.5 },
                    pressed && { transform: [{ translateY: 2 }] },
                  ]}
                >
                  <NineSlice name="cc_subtab_on" />
                  <Text style={styles.rerollText}>⟳ Reroll · {tavern.reroll.free ? 'Free' : `${tavern.reroll.cost} gold`}</Text>
                </Pressable>
              </>
            )}
          </ScrollView>
          {tavern?.unlocked && travelling && active ? (
            <View style={styles.footer}>
              <TravelActions
                active={active}
                now={now}
                busy={busy}
                onFight={fight}
                onChoose={(c) => void choose(c)}
                onRetreat={() => {
                  setOnRoad(false);
                  void retreat();
                }}
              />
            </View>
          ) : tavern?.unlocked && !travelling && result ? (
            <View style={styles.footer}>
              <OutcomeActions
                fight={result.fight}
                adventure={result.adventure}
                busy={busy}
                onDone={dismissResult}
                onRetry={() => {
                  dismissResult();
                  fight();
                }}
                onRetreat={() => {
                  dismissResult();
                  void retreat();
                }}
              />
            </View>
          ) : tavern?.unlocked && !travelling && open ? (
            <View style={styles.footer}>
              <StartButton offer={open} fatigue={fatigue?.value ?? 0} busyOnRoad={!!active} busy={busy} onStart={() => void start()} />
            </View>
          ) : null}
        </View>
      </View>
      {inspect && hero && result && <ItemSheet owned={inspect} hero={hero} onClose={() => setInspect(null)} insets={insets} />}
    </View>
  );
}

export function barkeepContext(t: TavernDto | null, arrived: boolean, last: LastOutcome, fatigue: number): BarkeepContext | null {
  if (!t || !t.unlocked) return null;
  if (t.active) return arrived ? 'arrived' : 'travelling';
  if (last?.kind === 'won') return last.dangerous ? 'wonDangerous' : 'won';
  if (last?.kind === 'retreated') return 'retreated';
  if (last?.kind === 'ate') return 'ate';
  if (fatigueStage(fatigue).key === 'done') return 'done';
  if (fatigue >= 60) return 'tired';
  if (t.adventuresCompleted === 0) return 'first';
  return fatigue === 0 ? 'fresh' : 'welcome';
}

/** A line for the context, shown for a few seconds; tapping Gunther asks for another. */
function useBarkeep(context: BarkeepContext | null): [BarkeepLine | null, () => void] {
  const [seed] = useState(() => Math.floor(Math.random() * 997));
  const [said, setSaid] = useState<{ context: BarkeepContext | null; n: number; shown: boolean }>({ context: null, n: 0, shown: false });
  // A new situation: a new line (set during render, so there's no flash of the old one).
  if (said.context !== context) setSaid({ context, n: said.n + 1, shown: !!context });
  const lines = context ? BARKEEP_LINES[context] : [];
  const line = said.shown && lines.length ? lines[(seed + said.n) % lines.length]! : null;
  useEffect(() => {
    if (!said.shown) return;
    const t = setTimeout(() => setSaid((s) => ({ ...s, shown: false })), LINE_MS);
    return () => clearTimeout(t);
  }, [said.n, said.shown]);
  const again = useCallback(() => setSaid((s) => ({ ...s, n: s.n + 1, shown: !!s.context })), []);
  return [line, again];
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1a0f0a', overflow: 'hidden' },
  body: { flex: 1, gap: 8 },
  fatigue: { marginHorizontal: SIDE },
  panel: { flex: 1, marginHorizontal: SIDE, paddingHorizontal: PANEL_PAD + 2, paddingTop: PANEL_PAD, paddingBottom: PANEL_PAD - 2 },
  wash: { position: 'absolute', left: 12, right: 12, top: 12, bottom: 12, borderRadius: 6, backgroundColor: '#f6ead0', opacity: 0.4 },
  content: { gap: 13, paddingBottom: 12, paddingTop: 14, paddingHorizontal: 6 },
  footer: { paddingTop: 10, paddingHorizontal: 6, paddingBottom: 4, borderTopWidth: 1.5, borderTopColor: '#a8865a66' },
  wait: { fontFamily: BREE, fontSize: 14, color: C.inkSoft, textAlign: 'center', paddingVertical: 18 },
  reroll: { height: 46, alignSelf: 'center', minWidth: 200, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  rerollText: { fontFamily: BREE, fontSize: 16, color: C.onGold, ...onGoldShadow },
});
