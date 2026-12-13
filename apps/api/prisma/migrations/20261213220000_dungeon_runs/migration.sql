-- Dungeon keys, the loot collection and runs (docs/dungeon-spec.md §8).
ALTER TABLE "Character" ADD COLUMN     "dungeonKeys" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "dungeonKeysAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "dungeonLoot" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "DungeonRun" (
    "id" UUID NOT NULL,
    "characterId" UUID NOT NULL,
    "dungeon" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "level" INTEGER NOT NULL,
    "intro" BOOLEAN NOT NULL DEFAULT false,
    "free" BOOLEAN NOT NULL DEFAULT false,
    "rooms" TEXT[],
    "room" INTEGER NOT NULL DEFAULT 0,
    "defeats" INTEGER NOT NULL DEFAULT 0,
    "battleId" UUID,
    "chestDay" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "DungeonRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DungeonRun_characterId_status_idx" ON "DungeonRun"("characterId", "status");

-- CreateIndex
CREATE INDEX "DungeonRun_characterId_dungeon_chestDay_idx" ON "DungeonRun"("characterId", "dungeon", "chestDay");

-- One active run per hero.
CREATE UNIQUE INDEX "DungeonRun_one_active" ON "DungeonRun"("characterId") WHERE "status" = 'active';

-- AddForeignKey
ALTER TABLE "DungeonRun" ADD CONSTRAINT "DungeonRun_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
