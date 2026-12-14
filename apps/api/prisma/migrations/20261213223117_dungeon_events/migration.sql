-- AlterTable
ALTER TABLE "DungeonRun" ADD COLUMN     "buffs" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "foeLevels" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "scene" TEXT,
ADD COLUMN     "sceneLog" JSONB;
