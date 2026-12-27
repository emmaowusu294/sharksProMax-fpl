-- PART E: notifications. Which phones said yes, and what was sent to them.
--
-- BACKUP FIRST. In Neon: Branches > Create branch > from your main branch, with
-- its current data. Name it "before-part-e". Then run this on the MAIN branch.
--
-- Safe to run twice: the second time changes nothing.
-- It only adds two empty tables. It does not change any table you have.
-- Everything happens together: if one step fails, nothing is changed.

BEGIN;

-- Stop if this is the wrong database, or if Part D is missing.
DO $$
BEGIN
    IF to_regclass('"SharksParticipants"') IS NULL
        OR to_regclass('"SavedTeams"') IS NULL
        OR to_regclass('"__EFMigrationsHistory"') IS NULL THEN
        RAISE EXCEPTION 'STOPPED: this is not the Sharks database, or Part D is missing.';
    END IF;
END $$;

-- STEP 1: the new tables. Made by Entity Framework.

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261227012230_AddNotifications') THEN
    CREATE TABLE "PushPhones" (
        "Id" uuid NOT NULL,
        "Endpoint" character varying(1000) NOT NULL,
        "PublicKey" character varying(100) NOT NULL,
        "Secret" character varying(30) NOT NULL,
        "FplEntryId" integer,
        "IsAdmin" boolean NOT NULL,
        "WantsDeadline" boolean NOT NULL,
        "WantsYoureIn" boolean NOT NULL,
        "WantsTeamsOpen" boolean NOT NULL,
        "WantsFirstPlace" boolean NOT NULL,
        "WantsWinner" boolean NOT NULL,
        "WantsAdminNews" boolean NOT NULL,
        "Stories" character varying(10) NOT NULL,
        CONSTRAINT "PK_PushPhones" PRIMARY KEY ("Id")
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261227012230_AddNotifications') THEN
    CREATE TABLE "PushSent" (
        "PhoneId" uuid NOT NULL,
        "Message" character varying(200) NOT NULL,
        "Kind" character varying(60) NOT NULL,
        "FplEntryId" integer,
        "SentAt" timestamp with time zone NOT NULL,
        CONSTRAINT "PK_PushSent" PRIMARY KEY ("PhoneId", "Message")
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261227012230_AddNotifications') THEN
    CREATE UNIQUE INDEX "IX_PushPhones_Endpoint" ON "PushPhones" ("Endpoint");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261227012230_AddNotifications') THEN
    CREATE INDEX "IX_PushSent_FplEntryId" ON "PushSent" ("FplEntryId");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261227012230_AddNotifications') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20261227012230_AddNotifications', '10.0.11');
    END IF;
END $EF$;

COMMIT;

-- STEP 2: look at the result. Expect 2 new tables, and your old numbers.
SELECT
    (SELECT count(*) FROM information_schema.tables
        WHERE table_schema = current_schema()
        AND table_name IN ('PushPhones', 'PushSent')) AS "new tables",
    (SELECT count(*) FROM "SharksParticipants") AS "members",
    (SELECT count(*) FROM "GameweekResults") AS "saved scores",
    (SELECT count(*) FROM "GameweekEntries") AS "entries",
    (SELECT count(*) FROM "SavedTeams") AS "saved pitches";
