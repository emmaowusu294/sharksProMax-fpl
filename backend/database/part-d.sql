-- PART D: our own copy of the pitches of finished gameweeks.
--
-- BACKUP FIRST. In Neon: Branches > Create branch > from your main branch, with
-- its current data. Name it "before-part-d". Then run this on the MAIN branch.
--
-- Safe to run twice: the second time changes nothing.
-- It only adds three empty tables. It does not change any table you have.
-- Everything happens together: if one step fails, nothing is changed.

BEGIN;

-- Stop if this is the wrong database, or if Part C is missing.
DO $$
BEGIN
    IF to_regclass('"SharksParticipants"') IS NULL
        OR to_regclass('"GameweekResults"') IS NULL
        OR to_regclass('"__EFMigrationsHistory"') IS NULL THEN
        RAISE EXCEPTION 'STOPPED: this is not the Sharks database, or Part C is missing.';
    END IF;
END $$;

-- STEP 1: the new tables. Made by Entity Framework.

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261224024902_AddSavedPitches') THEN
    CREATE TABLE "SavedPlayers" (
        "Season" character varying(7) NOT NULL,
        "Gameweek" integer NOT NULL,
        "PlayerId" integer NOT NULL,
        "Name" character varying(100) NOT NULL,
        "Club" character varying(50) NOT NULL,
        "ClubCode" character varying(5) NOT NULL,
        "Role" integer NOT NULL,
        "Points" integer NOT NULL,
        "Matches" jsonb NOT NULL,
        CONSTRAINT "PK_SavedPlayers" PRIMARY KEY ("Season", "Gameweek", "PlayerId")
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261224024902_AddSavedPitches') THEN
    CREATE TABLE "SavedTeams" (
        "Id" uuid NOT NULL,
        "Season" character varying(7) NOT NULL,
        "Gameweek" integer NOT NULL,
        "ParticipantId" uuid NOT NULL,
        "Chip" character varying(20),
        "TransferCost" integer NOT NULL,
        "SavedAt" timestamp with time zone NOT NULL,
        CONSTRAINT "PK_SavedTeams" PRIMARY KEY ("Id"),
        CONSTRAINT "FK_SavedTeams_SharksParticipants_ParticipantId" FOREIGN KEY ("ParticipantId") REFERENCES "SharksParticipants" ("Id") ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261224024902_AddSavedPitches') THEN
    CREATE TABLE "SavedPicks" (
        "TeamId" uuid NOT NULL,
        "Position" integer NOT NULL,
        "PlayerId" integer NOT NULL,
        "IsCaptain" boolean NOT NULL,
        "IsViceCaptain" boolean NOT NULL,
        "Multiplier" integer NOT NULL,
        "CameInForId" integer,
        CONSTRAINT "PK_SavedPicks" PRIMARY KEY ("TeamId", "Position"),
        CONSTRAINT "FK_SavedPicks_SavedTeams_TeamId" FOREIGN KEY ("TeamId") REFERENCES "SavedTeams" ("Id") ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261224024902_AddSavedPitches') THEN
    CREATE INDEX "IX_SavedTeams_ParticipantId" ON "SavedTeams" ("ParticipantId");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261224024902_AddSavedPitches') THEN
    CREATE UNIQUE INDEX "IX_SavedTeams_Season_Gameweek_ParticipantId" ON "SavedTeams" ("Season", "Gameweek", "ParticipantId");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261224024902_AddSavedPitches') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20261224024902_AddSavedPitches', '10.0.11');
    END IF;
END $EF$;

COMMIT;

-- STEP 2: look at the result. Expect 3 new tables, and your old numbers.
SELECT
    (SELECT count(*) FROM information_schema.tables
        WHERE table_schema = current_schema()
        AND table_name IN ('SavedTeams', 'SavedPicks', 'SavedPlayers')) AS "new tables",
    (SELECT count(*) FROM "SharksParticipants") AS "members",
    (SELECT count(*) FROM "GameweekResults") AS "saved scores",
    (SELECT count(*) FROM "GameweekEntries") AS "entries";
