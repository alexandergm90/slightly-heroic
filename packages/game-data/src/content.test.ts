import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERO_CLASSES, type HeroClass } from './combatants.js';
import { DUNGEON_ROADMAP, ROOM_LAYOUT, dungeonCollection, isDungeonPlayable, lootSources, type DungeonDef, type DungeonRoom } from './dungeons.js';
import { ENEMY_INTROS } from './enemyIntros.js';
import { ITEM_LIST, ITEMS } from './items.js';
import { ENEMIES } from './combatants.js';

// The content validator (docs/darkwood-spec.md §8.9): every dungeon, every room, every event and
// every item checked the same way, so a new dungeon is caught here and not by a player. The client's
// own checks (rigs, portraits, art files) are in apps/mobile/scripts/equipment.test.mjs.

const playable = DUNGEON_ROADMAP.filter(isDungeonPlayable);
const roomsOf = (d: DungeonDef): DungeonRoom[] => [...(d.rooms ?? []).flatMap((slot) => [slot].flat()), ...(d.introBoss ? [d.introBoss] : [])];
const CLASSES = Object.keys(HERO_CLASSES) as HeroClass[];

describe('ids', () => {
  it('items, dungeons and rooms are unique', () => {
    const itemIds = ITEM_LIST.map((i) => i.id);
    expect(itemIds.filter((id, i) => itemIds.indexOf(id) !== i)).toEqual([]);
    const keys = DUNGEON_ROADMAP.map((d) => d.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const d of playable) {
      const ids = roomsOf(d).map((r) => r.id);
      expect(ids.filter((id, i) => ids.indexOf(id) !== i), d.key).toEqual([]);
    }
  });
});

describe.each(playable.map((d) => [d.key, d] as const))('%s', (_key, d) => {
  it('follows the ten-room layout, each slot of its kind', () => {
    expect(d.rooms).toHaveLength(ROOM_LAYOUT.length);
    d.rooms!.forEach((slot, i) => {
      for (const room of [slot].flat()) expect(room.kind === ROOM_LAYOUT[i] || (ROOM_LAYOUT[i] === 'random' && room.kind === 'normal'), `${room.id} in slot ${i + 1}`).toBe(true);
    });
  });

  it('every enemy exists and has a first-meeting card; every fighting room has foes', () => {
    for (const room of roomsOf(d)) {
      if (room.kind !== 'event') expect(room.enemies.length, room.id).toBeGreaterThan(0);
      const ids = room.enemies.map((e) => e.id);
      expect(new Set(ids).size, `${room.id}: duplicate enemy ids`).toBe(ids.length);
      for (const e of room.enemies) {
        expect(ENEMIES[e.key], `${room.id}: ${e.key}`).toBeDefined();
        expect(ENEMY_INTROS[e.key], `${e.key} has no intro`).toBeDefined();
      }
    }
  });

  it('every special has a name and sane timings; summons name a rig', () => {
    const keys = new Set(roomsOf(d).flatMap((r) => r.enemies.map((e) => e.key)));
    for (const key of keys) {
      const t = ENEMIES[key];
      for (const s of t.specials ?? (t.special ? [t.special] : [])) {
        expect(s.name, `${key}.${s.id}`).toBeTruthy();
        expect(s.chargeMs, `${key}.${s.id}`).toBeGreaterThan(0);
        expect(s.cooldownMs, `${key}.${s.id}`).toBeGreaterThan(0);
        if (s.summon) expect(s.summon.rig, `${key}.${s.id} summons no rig`).toBeTruthy();
        if (s.hitLabels) expect(s.hitLabels.length, `${key}.${s.id}: a label per hit`).toBe(s.hits ?? 1);
      }
    }
  });

  describe('events', () => {
    const events = roomsOf(d).filter((r) => r.event);

    it('every moment is reachable, every link leads somewhere, and every check has its own failure', () => {
      for (const room of events) {
        const { start, moments } = room.event!.script;
        expect(moments[start], `${room.id}: start`).toBeDefined();
        const seen = new Set<string>([start]);
        const queue = [start];
        while (queue.length) {
          const m = moments[queue.shift()!]!;
          expect(m.choices.length, `${room.id}.${m.id}`).toBeGreaterThan(0);
          for (const c of m.choices) {
            if (c.check) expect(c.failure, `${room.id}.${m.id}.${c.id}: a check needs a failure`).toBeDefined();
            if (!c.check) expect(c.failure, `${room.id}.${m.id}.${c.id}: a failure without a check`).toBeUndefined();
            for (const r of [c.success, c.failure]) {
              if (!r) continue;
              expect(!!r.next !== !!r.end, `${room.id}.${m.id}.${c.id}: next or end, not both or neither`).toBe(true);
              if (r.next) {
                expect(moments[r.next], `${room.id}.${m.id}.${c.id} → ${r.next}`).toBeDefined();
                if (!seen.has(r.next)) seen.add(r.next), queue.push(r.next);
              }
              if (r.end?.kind === 'fight') expect(room.enemies.length, `${room.id}: a fight with no foes`).toBeGreaterThan(0);
            }
          }
        }
        expect([...seen].sort(), `${room.id}: unreachable moments`).toEqual(Object.keys(moments).sort());
      }
    });

    it('every moment has a safe way on: no check, no price, no fight', () => {
      for (const room of events) {
        for (const m of Object.values(room.event!.script.moments)) {
          const safe = m.choices.some((c) => !c.check && !c.price && c.success.end?.kind !== 'fight');
          // Drawing a weapon is always offered where there's someone to fight; it's not "safe", but it's a way on.
          expect(safe || room.enemies.length > 0, `${room.id}.${m.id}`).toBe(true);
        }
      }
    });
  });

  describe('loot', () => {
    const collection = dungeonCollection(d);

    it('every source tag names an enemy or a room of this dungeon, and only tags collectibles', () => {
      const rooms = roomsOf(d);
      for (const [item, tags] of Object.entries(d.loot?.sources ?? {})) {
        expect(collection, `${item} is tagged but never rolled`).toContain(item);
        for (const t of tags) {
          const ok = t.startsWith('room:') ? rooms.some((r) => `room:${r.id}` === t) : rooms.some((r) => r.enemies.some((e) => `enemy:${e.key}` === t));
          expect(ok, `${item}: ${t}`).toBe(true);
        }
      }
    });

    it('every collectible exists and has a source', () => {
      for (const id of collection) {
        expect(ITEMS[id], id).toBeDefined();
        expect(lootSources(d, id).length, `${id} can't drop anywhere`).toBeGreaterThan(0);
      }
    });

    it('every class can collect something at every rarity up to rare, and has an uncommon and a rare weapon', () => {
      for (const cls of CLASSES) {
        const mine = collection.map((id) => ITEMS[id]!).filter((i) => !i.classes || i.classes.includes(cls));
        for (const rarity of ['common', 'uncommon', 'rare'] as const) expect(mine.some((i) => i.rarity === rarity), `${cls} ${rarity}`).toBe(true);
        for (const rarity of ['uncommon', 'rare'] as const) {
          expect(mine.some((i) => i.slot === 'mainHand' && i.rarity === rarity && i.classes?.includes(cls)), `${cls}: no ${rarity} weapon`).toBe(true);
        }
      }
    });
  });
});

describe('the engine knows no content', () => {
  it('packages/combat names no dungeon, enemy or rig', () => {
    const dir = join(import.meta.dirname, '../../combat/src');
    const words = [...DUNGEON_ROADMAP.map((d) => d.key), ...Object.keys(ENEMIES)];
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))) {
      const src = readFileSync(join(dir, file), 'utf-8');
      for (const w of words) expect(src.includes(`'${w}'`) || src.includes(`"${w}"`), `${file} mentions ${w}`).toBe(false);
    }
  });
});
