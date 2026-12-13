-- Negotiations: a scene on arrival before (or instead of) the fight.
ALTER TABLE "Adventure" ADD COLUMN "scene" TEXT,
ADD COLUMN "sceneLog" JSONB,
ADD COLUMN "foeLevels" INTEGER NOT NULL DEFAULT 0;
