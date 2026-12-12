-- Guest accounts: email becomes optional, guests sign in with a token (only its hash is stored).
ALTER TABLE "Account" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "Account" ADD COLUMN "isGuest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Account" ADD COLUMN "tokenHash" TEXT;
CREATE UNIQUE INDEX "Account_tokenHash_key" ON "Account"("tokenHash");

-- Heroes from character creation: title, the four core choices and the full look.
ALTER TABLE "Character" ADD COLUMN "nameKey" TEXT;
ALTER TABLE "Character" ADD COLUMN "title" TEXT NOT NULL DEFAULT 'the Slightly Heroic';
ALTER TABLE "Character" ADD COLUMN "race" TEXT NOT NULL DEFAULT 'human';
ALTER TABLE "Character" ADD COLUMN "gender" TEXT NOT NULL DEFAULT 'male';
ALTER TABLE "Character" ADD COLUMN "body" TEXT NOT NULL DEFAULT 'slim';
ALTER TABLE "Character" ADD COLUMN "heroClass" TEXT NOT NULL DEFAULT 'warrior';
ALTER TABLE "Character" ADD COLUMN "look" JSONB NOT NULL DEFAULT '{}';

-- Existing rows (the dev character): same normalisation as nameKey() for plain ASCII names,
-- with the id appended if two old rows would collide.
UPDATE "Character" c SET "nameKey" = lower(regexp_replace(c."name", '[^A-Za-z]', '', 'g'));
UPDATE "Character" c SET "nameKey" = c."nameKey" || '_' || c."id"
WHERE EXISTS (SELECT 1 FROM "Character" d WHERE d."nameKey" = c."nameKey" AND d."id" < c."id");
ALTER TABLE "Character" ALTER COLUMN "nameKey" SET NOT NULL;
CREATE UNIQUE INDEX "Character_nameKey_key" ON "Character"("nameKey");
