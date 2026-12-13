-- Adventure Time (a daily hourglass) is replaced by fatigue (docs/tavern-spec.md §3).
ALTER TABLE "Character" DROP COLUMN "adventureDay",
DROP COLUMN "adventureMinutes",
ADD COLUMN     "fatigue" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "fatigueAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "mealDay" TEXT;
