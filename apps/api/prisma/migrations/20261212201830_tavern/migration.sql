-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "adventureDay" TEXT,
ADD COLUMN     "adventureMinutes" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "adventuresCompleted" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "freeRerollDay" TEXT;

-- CreateTable
CREATE TABLE "Adventure" (
    "id" UUID NOT NULL,
    "characterId" UUID NOT NULL,
    "templateId" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "specialization" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'offered',
    "offerDay" TEXT NOT NULL,
    "level" INTEGER,
    "xp" INTEGER,
    "gold" INTEGER,
    "gearChance" DOUBLE PRECISION,
    "cost" INTEGER,
    "departedAt" TIMESTAMP(3),
    "arrivesAt" TIMESTAMP(3),
    "defeats" INTEGER NOT NULL DEFAULT 0,
    "battleId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "Adventure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Adventure_characterId_status_idx" ON "Adventure"("characterId", "status");

-- AddForeignKey
ALTER TABLE "Adventure" ADD CONSTRAINT "Adventure_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
