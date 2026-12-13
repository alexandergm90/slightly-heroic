# The Economy: design spec

Gold should feel earned and should always have somewhere useful to go. Today it only piles up: the Tavern pays a predictable daily amount, dungeons pay without limit, and the only things to spend it on are rerolls and the odd bribe. This spec adds the places gold leaves the game (the Market and the Smithy), puts dungeons on the same daily budget as the Tavern, and fixes what gems will and won't buy.

Status: **design only.** Nothing here is built yet. Numbers are starting values, meant to be tuned against the sim in §10.

Decided on 2026-12-13:
- ~~**Dungeon rooms cost fatigue** (§3).~~ **Reversed the same day:** dungeons cost keys, not fatigue (docs/dungeon-spec.md §1, §4). §3's dungeon section is kept for its reward reasoning only.
- **Player trading is postponed** (§8).
- **Gems buy looks and convenience, never power** (§7).

---

## 1. Pillars

- **One budget.** Fatigue is the only limit on earning, whichever activity the hero spends it on. Gold per day is then predictable, and every price can be set against it.
- **More sinks than faucets.** A player should always want more things than a day's gold can buy, so they have to choose. Gold that piles up makes every new feature feel cheap on its first day.
- **Gold buys progress, not shortcuts around play.** Gear, upgrades and a little extra food. Nothing that skips a fight.
- **Your gear is yours.** Catalog items are identical copies, so upgrades are what make an item personal. The Smithy is the core of the economy, not the Market.
- **Nothing breaks.** No upgrade failures, no item loss, no decay. "Losing is cheap" holds here too.

## 2. The unit: a day of gold

Every price is set in terms of one number: the gold a hero earns from a full day's fatigue budget on standard long adventures.

```
dayGold(level) = goldPerFatigue(level) × FATIGUE.dailyBudget
               = 3.31 × (1 + 0.15 × (level − 1)) × 116
```

| Level | 1 | 3 | 5 | 10 | 15 | 20 | 30 |
|---|---|---|---|---|---|---|---|
| Gold per fatigue point | 3.31 | 4.30 | 5.30 | 7.78 | 10.26 | 12.74 | 17.71 |
| `dayGold` | 384 | 499 | 614 | 902 | 1190 | 1478 | 2054 |

Real income is a little higher (specializations average about ×1.1, selling gear adds about 5%, expeditions will add more later). The sinks below are deliberately larger than all of it put together.

Lives in game-data as `dayGold(level)` (new `economy.ts`). Prices are computed from it, never hard-coded, so a change to the Tavern gold formula moves every price with it.

## 3. Income

| Source | Limit | Gold | Notes |
|---|---|---|---|
| Tavern adventures | fatigue | `goldPerFatigue × fatigue × tier × specialization` | unchanged |
| Dungeon rooms | keys (dungeon spec) | from the room's level, see dungeon spec §4 | was unlimited |
| Scene finds | inside an adventure | 10–30% of the adventure's gold | unchanged |
| Selling gear | drops (~2.6 a day) | `worth(rarity, level)` | unchanged, kept low |
| Expeditions (later) | one at a time | 25% share target | Tavern spec §12 |

### Dungeons join the fatigue budget

> **Superseded:** dungeons are limited by keys instead (docs/dungeon-spec.md). The reward-by-room-level idea and the daily boss chest below carried over.

Today any room, the boss included, can be fought again and again for full rewards. A Night Shift run pays about 165 gold and several items in a few minutes, which outearns the Tavern without limit and would set the real price of everything in the Market.

| Rule | Value | Config |
|---|---|---|
| Room cost | +3 fatigue, paid at the start of the fight | `DUNGEON.roomFatigue` |
| Boss cost | +6 fatigue | `DUNGEON.bossFatigue` |
| Limit | a fight can start only if `fatigue + cost ≤ 100` | same rule as adventures |
| Lost fight | fatigue is not refunded; one free retry, like adventures | |
| Practice yard | free, pays nothing | unchanged |

**Rewards come from the room's level, not the hero's.** Gold and XP follow the Tavern's per-point formulas at the room's level, so farming an easy room pays easy-room money:

```
roomGold = goldPerFatigue(room level) × cost × DUNGEON.goldShare   (0.8)
roomXp   = xpPerFatigue(room level)   × cost × DUNGEON.xpShare     (1.0)
```

Dungeons pay a little less gold than the Tavern and make up for it with **gear**: the existing loot tables in `rewards.ts` stay. Their roll chances are tuned so a point of fatigue in a dungeon gives about 1.5× the Tavern's gear chance, and only dungeons drop boss items.

**The boss's daily chest.** The first boss kill each game day also opens a chest: the guaranteed boss-item roll (today's `chance: 1` Grubbert pool) moves into the chest. Later kills that day use the rest of the table. This keeps "kill the boss today" as a goal without making the boss a slot machine.

The run itself (sequential rooms, checkpoints, keys, new dungeons) belongs in the dungeon spec. This spec only fixes the budget it has to fit into.

## 4. Spending

| Sink | Where | Size | Unlock |
|---|---|---|---|
| Buying gear | Market | 0.05–0.9 day an item | Lv 3 |
| Food | Market | about 0.5 day for the daily maximum | Lv 3 |
| Upgrades | Smithy | 0.5–2.25 days to take one item to +5 | Lv 4 |
| Rerolls | Tavern | `10 + 5 × level`, about 4% of a day | Lv 1 |
| Bribes | Tavern scenes | a share of that adventure's gold | Lv 1 |
| Buyback | Market | the sell price | Lv 3 |

At level 10 a player who wants everything (an at-level rare and uncommon from the Market, the daily food, +1 on eight rare items) would spend about 1,610 gold: almost two days of gold. That gap is the point: they choose.

## 5. The Market (Lv 3)

A merchant with a fresh stall every game day. The building already exists in town (`town/world.ts`, `market`); its "Buy and sell" and "Daily deals" rows become real.

### 5.1 The stall

Six slots, rolled per hero per game day (seed from hero id and `tavernDay`, like Tavern offers), so the stall is the same every time you look that day.

| Slots | What | Rules |
|---|---|---|
| 3 | Gear | item level from `level − 1` to `level + 1`; at least 2 usable by the hero's class; never starter or boss items |
| 1 | Deal of the day | gear, one rarity higher on the roll table, 30% off |
| 2 | Food | from the food list below |

Gear rarity weights: common 45, uncommon 40, rare 14, epic 1 (the deal slot shifts these up one step). Legendary is never sold.

Each gear slot can be bought once. Food slots can be bought until the daily food cap. The stall restocks only at the daily reset: no paid restocks, so there's no reason to stare at it.

### 5.2 Prices

```
buyPrice(item) = dayGold(item level) × RARITY_PRICE[rarity]
RARITY_PRICE   = common 0.05, uncommon 0.12, rare 0.35, epic 0.9
```

| Item level | Common | Uncommon | Rare | Epic |
|---|---|---|---|---|
| 1 | 19 | 46 | 134 | 346 |
| 5 | 31 | 74 | 215 | 553 |
| 10 | 45 | 108 | 316 | 812 |
| 20 | 74 | 177 | 517 | 1330 |
| 30 | 103 | 246 | 719 | 1849 |

**Invariant (tested):** an item's sell value is never more than 25% of its buy price, so nothing can be bought and sold at a profit. With today's `worth()` the ratio runs from 16% (level 1 common) to 24% (level 30 common).

### 5.3 Selling and buyback

Selling stays where it is (the bag, `POST /inventory/sell`) and also gets a "Sell" tab in the Market. Sell prices don't change.

**Buyback:** the last 10 items sold this game day can be bought back at the price they sold for. It protects against mis-taps; it isn't storage. The list clears at the daily reset.

Selling is now a choice against salvage (§6.3): gold now, or materials for upgrades.

### 5.4 Food

This is the Tavern spec's Phase 2 food, sold here.

| Food | Fatigue | Price |
|---|---|---|
| Stale bread | −3 | `foodPrice × 3` |
| Suspicious cheese | −5 | `foodPrice × 5` |
| Roasted chicken | −10 | `foodPrice × 10` |

```
foodPrice(level) = goldPerFatigue(level) × FOOD.priceFactor   (2.0)
FOOD.dailyCap    = 30 points bought per game day
```

A bought point of fatigue costs **twice** the gold it earns back. Food therefore always loses gold: it turns spare gold into extra XP and gear chances, which is exactly what a sink should do. At level 10 the daily maximum costs about 470 gold (half a day), for about 26% more play.

Gunther's free stew (−20) stays and doesn't count against the cap. Food found on adventures and in crafting comes later; found food doesn't count against the cap either, but its supply is controlled by drop rates.

Food bought is eaten at once (no stockpiling), so the cap is simple to enforce and to explain: "The merchant won't sell you more than one roasted chicken's worth of food a day. He has seen what happens."

## 6. The Smithy (Lv 4)

The building already exists (`smithy`); "Upgrade gear" becomes real and "Salvage" is added. Crafting comes later.

### 6.1 Upgrades

Each owned item gets an upgrade level from +0 to +5 (+10 later, with the next region).

| Rule | Value |
|---|---|
| Bonus | each step adds 6% of the item's base numbers: weapon damage, stats and attributes (rounded, at least +1 to anything above 0). +5 is +30%. |
| Not upgraded | passives and ability tweaks |
| Failure | never. Pay and it works. |
| Shown | the name gets "+3", the frame gets a small pip per step |
| Equip level | unchanged |

```
upgradeGold(item, step) = dayGold(item level) × RARITY_UPGRADE[rarity] × STEP_GOLD[step]
STEP_GOLD      = +1 0.10, +2 0.15, +3 0.25, +4 0.40, +5 0.60   (1.5 in total)
RARITY_UPGRADE = common 0.5, uncommon 0.75, rare 1.0, epic 1.5, legendary 2.0
```

A rare at level 10 costs 90 / 135 / 226 / 361 / 541 gold for +1 to +5, 1,353 in total (1.5 days). An epic costs 2.25 days.

Gear is replaced every few levels, so the early steps are cheap enough to do on anything decent. +4 and +5 are for items the player means to keep.

**Upgrades stay on the item.** They aren't transferred to a replacement and aren't refunded on sale. Salvaging an upgraded item gives back 50% of the materials spent on it (not the gold).

### 6.2 Materials

Two stackable materials. They aren't tradable and have no sell value.

| Material | From | Used for |
|---|---|---|
| **Scrap** | salvaging any item | every upgrade step |
| **Glimmer** | salvaging rare or better items | +4 and +5 |

```
upgradeScrap(step)   = +1 2, +2 4, +3 8, +4 14, +5 22   (× RARITY_UPGRADE)
upgradeGlimmer(step) = +4 1, +5 2                        (× RARITY_UPGRADE, rounded up)
```

### 6.3 Salvage

Breaks an unequipped item down instead of selling it.

| Rarity | Scrap | Glimmer |
|---|---|---|
| Common | 2 | 0 |
| Uncommon | 5 | 0 |
| Rare | 10 | 1 |
| Epic | 20 | 3 |
| Legendary | 40 | 6 |

Scrap is multiplied by `1 + 0.1 × (item level − 1)`, rounded. Starter items give 1 Scrap. Salvage has the same buyback protection as selling (§5.3), at no cost, the same day.

## 7. Gems

The top bar already shows a gem pill. `gems` in `@slightly-heroic/shared` has no server field yet and stays that way until there's something to buy. The rules are fixed now so nothing built in the meantime depends on breaking them.

**Gems may buy:**
- looks: barber changes, outfits and cosmetic gear skins;
- hero slots past the four free ones;
- convenience that doesn't change totals: e.g. finishing a trip's travel now (the fatigue is already paid).

**Gems never buy:** gold, gear, materials, upgrades, fatigue or food, stats, or extra rerolls.

Gold and gems never convert either way. This keeps a future player market from turning into a way to sell gold for money.

## 8. Player trading (postponed)

Not planned until these are in place:
- the gold ledger (§9) has run long enough to show what normal gold flow looks like;
- linked accounts: guest accounts and four hero slots per account make it trivial to feed one hero from many;
- items that are worth trading. Identical catalog items turn a market into a price list.

If it comes, the starting shape is an **auction house**, not direct trades:
- a 10% gold tax on each sale (a sink);
- a level gate;
- only items marked tradable in the catalog; upgraded items aren't tradable;
- gold only, never gems.

## 9. Server

### Data

- `ItemInstance.upgrade Int @default(0)`.
- **`Stack`** for stackable things (materials now, found food later): `characterId`, `kind`, `count`, unique per hero and kind.
- **`MarketDay`** per hero and game day: the rolled stall (slot → item id and price), what's been bought, and food points bought. Rolled lazily on the first `GET /market` of the day.
- **`Sold`** rows for buyback: item instance data, price, game day. Or keep the `ItemInstance` row with a `soldAt` and hide it, so buyback just clears `soldAt` (preferred: nothing to copy, and the item keeps its upgrade).
- **`GoldLedger`**: `characterId`, `delta`, `balanceAfter`, `reason` (`adventure`, `battle`, `scene`, `sell`, `buy`, `buyback`, `food`, `upgrade`, `reroll`, `bribe`, `dev`), `ref` (battle, adventure or item id), `createdAt`.

**One way to change gold.** All gold changes go through a single helper, `changeGold(tx, heroId, delta, reason, ref)`. It refuses to go below zero (the conditional `updateMany` already used by rerolls) and writes the ledger row in the same transaction. The four services that touch gold today (`grant.ts`, inventory, tavern, battles) switch to it.

### API

| Route | Does |
|---|---|
| `GET /heroes/:id/market` | today's stall, prices, food left today, buyback list |
| `POST /heroes/:id/market/buy` | `{ slot }`: buy gear, or food (eaten at once) |
| `POST /heroes/:id/market/buyback` | `{ itemId }` |
| `GET /heroes/:id/smithy` | materials, and the next step's cost for each item |
| `POST /heroes/:id/smithy/upgrade` | `{ itemId }`: one step |
| `POST /heroes/:id/smithy/salvage` | `{ itemId }` |
| `POST /battles` (changed) | charges dungeon fatigue; refuses when the hero is too tired |

Every purchase is idempotent the same way selling is: only the request that actually changes the row pays or charges.

### Game data (`economy.ts`)

`dayGold`, `RARITY_PRICE`, `buyPrice`, `rollMarketStall`, `FOOD`, `foodPrice`, `UPGRADE`, `upgradeCost`, `upgradedItem` (base numbers × upgrade), `salvageYield`, `DUNGEON`. `heroStats` takes upgrade levels into account.

Also in game-data: **cap the gold bonus at +50%** (`CAPS.goldBonus`). Luck adds 1% gold per point with no cap today, so a level 30 Rogue would earn over 60% more gold from luck alone and Luck would become the stat everyone stacks once gold matters.

## 10. Tuning and tests

A sim in `economy.test.ts`, like the Tavern's, plays a typical hero day by day from level 1 to 30 (all fatigue spent, half on dungeons, drops sold or salvaged) and checks:
- nothing can be bought and sold at a profit, at any level and rarity;
- food never earns back its price in gold;
- with a day's gold the hero can afford one at-level rare **or** the daily food **or** about two upgrade steps on rare gear, but not all three;
- a hero who spends all their gold keeps their equipped gear at about +2 to +3 on average;
- dungeon gold per fatigue point stays between 70% and 90% of the Tavern's, at every level;
- the gold bonus cap holds for every class at level 30.

The ledger is the live check: once real players exist, daily gold in versus out by level is the first chart to look at.

## 11. Build order

1. `changeGold` and `GoldLedger`; move existing gold changes onto it.
2. Dungeon fatigue and room-level rewards, the boss's daily chest, and the gold bonus cap. Update the Tavern spec's fatigue table.
3. `economy.ts` with the sim test.
4. Market: server, then the screen (stall, sell tab, buyback, food).
5. Smithy: `upgrade` on items, `Stack`, upgrade and salvage, then the screen.
6. Art brief for the merchant, the smith, food and material icons, and upgrade pips.

## 12. Later

- Crafting at the Smithy and Workshop (new items from materials), which needs gathering trips.
- Found food from adventures, with its own drop rates.
- The Alchemist's potions: per-fight buffs, bought with gold and herbs, never fatigue.
- Gem shop (§7) and the barber.
- +6 to +10 with the next region.
- Auction house, if §8's conditions are met.
