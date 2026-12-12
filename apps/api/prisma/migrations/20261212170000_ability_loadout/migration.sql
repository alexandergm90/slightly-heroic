-- Ability loadout: up to 3 chosen abilities per hero (empty = class default).
ALTER TABLE "Character" ADD COLUMN "abilities" TEXT[] DEFAULT ARRAY[]::TEXT[];
