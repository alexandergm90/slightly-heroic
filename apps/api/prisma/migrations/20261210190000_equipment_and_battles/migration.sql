-- Equipment, inventory and server-checked battles.
ALTER TABLE "Character" ADD COLUMN "starterGranted" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ItemInstance" (
    "id" UUID NOT NULL,
    "characterId" UUID NOT NULL,
    "itemId" TEXT NOT NULL,
    "equippedSlot" TEXT,
    "isNew" BOOLEAN NOT NULL DEFAULT true,
    "source" TEXT,
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItemInstance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Battle" (
    "id" UUID NOT NULL,
    "characterId" UUID NOT NULL,
    "encounter" TEXT NOT NULL,
    "seed" INTEGER NOT NULL,
    "heroSpec" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'started',
    "result" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "Battle_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ItemInstance_characterId_equippedSlot_key" ON "ItemInstance"("characterId", "equippedSlot");
CREATE INDEX "ItemInstance_characterId_idx" ON "ItemInstance"("characterId");
CREATE INDEX "Battle_characterId_status_idx" ON "Battle"("characterId", "status");

ALTER TABLE "ItemInstance" ADD CONSTRAINT "ItemInstance_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Battle" ADD CONSTRAINT "Battle_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
