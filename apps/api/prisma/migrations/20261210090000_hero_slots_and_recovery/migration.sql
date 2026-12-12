-- Character select: 4 free slots, the hero "Continue" resumes, and a 7-day recovery window for deleted heroes.
ALTER TABLE "Account" ADD COLUMN "characterSlots" INTEGER NOT NULL DEFAULT 4;
ALTER TABLE "Account" ADD COLUMN "lastCharacterId" UUID;

ALTER TABLE "Character" ADD COLUMN "lastPlayedAt" TIMESTAMP(3);
ALTER TABLE "Character" ADD COLUMN "deletedAt" TIMESTAMP(3);
