-- PART C: members, saved results and weekly entries.
--
-- Safe to run twice: the second time changes nothing.
-- It only adds things. It does not touch the "Payments" table.
-- Everything happens together: if one step fails, nothing is changed.

BEGIN;

-- Stop if this is the wrong database.
DO $$
BEGIN
    IF to_regclass('"SharksParticipants"') IS NULL
        OR to_regclass('"Payments"') IS NULL
        OR to_regclass('"__EFMigrationsHistory"') IS NULL THEN
        RAISE EXCEPTION 'STOPPED: this is not the Sharks database.';
    END IF;
END $$;

-- STEP 1: new columns and tables. Made by Entity Framework.

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "ApprovedAt" timestamp with time zone;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "JoinedGameweek" integer;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "JoinedSeason" character varying(7);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "Name" character varying(150) NOT NULL DEFAULT '';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "RemovedAt" timestamp with time zone;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "RequestedAt" timestamp with time zone;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "Status" character varying(20) NOT NULL DEFAULT 'pending';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    ALTER TABLE "SharksParticipants" ADD "TeamName" character varying(150) NOT NULL DEFAULT '';
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    CREATE TABLE "GameweekEntries" (
        "Id" uuid NOT NULL,
        "Season" character varying(7) NOT NULL,
        "Gameweek" integer NOT NULL,
        "ParticipantId" uuid NOT NULL,
        "MarkedAt" timestamp with time zone NOT NULL,
        "RemovedAt" timestamp with time zone,
        "ChangedLateAt" timestamp with time zone,
        CONSTRAINT "PK_GameweekEntries" PRIMARY KEY ("Id"),
        CONSTRAINT "FK_GameweekEntries_SharksParticipants_ParticipantId" FOREIGN KEY ("ParticipantId") REFERENCES "SharksParticipants" ("Id") ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    CREATE TABLE "GameweekResults" (
        "Id" uuid NOT NULL,
        "Season" character varying(7) NOT NULL,
        "Gameweek" integer NOT NULL,
        "Month" character varying(20) NOT NULL,
        "ParticipantId" uuid NOT NULL,
        "Played" boolean NOT NULL,
        "FplPoints" integer NOT NULL,
        "TransferCost" integer NOT NULL,
        "TripleCaptainExtra" integer NOT NULL,
        "BenchBoostPoints" integer NOT NULL,
        "SharksPoints" integer NOT NULL,
        "ChipUsed" character varying(20),
        "CaptainName" character varying(100),
        "SavedAt" timestamp with time zone NOT NULL,
        CONSTRAINT "PK_GameweekResults" PRIMARY KEY ("Id"),
        CONSTRAINT "FK_GameweekResults_SharksParticipants_ParticipantId" FOREIGN KEY ("ParticipantId") REFERENCES "SharksParticipants" ("Id") ON DELETE RESTRICT
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    CREATE INDEX "IX_GameweekEntries_ParticipantId" ON "GameweekEntries" ("ParticipantId");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    CREATE UNIQUE INDEX "IX_GameweekEntries_Season_Gameweek_ParticipantId" ON "GameweekEntries" ("Season", "Gameweek", "ParticipantId");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    CREATE INDEX "IX_GameweekResults_ParticipantId" ON "GameweekResults" ("ParticipantId");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    CREATE UNIQUE INDEX "IX_GameweekResults_Season_Gameweek_ParticipantId" ON "GameweekResults" ("Season", "Gameweek", "ParticipantId");
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20261222232848_AddMembersResultsAndEntries') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20261222232848_AddMembersResultsAndEntries', '10.0.11');
    END IF;
END $EF$;

-- STEP 2: add 31 approved members. The names, teams and numbers are made up,
-- because this repo is public. For a real league, put your own people here.
-- They all count from gameweek 1.
--
-- If someone is already saved, we only fill them in when their name is empty,
-- which means the row is from before Part C. So running this again never
-- brings back a member you removed.

INSERT INTO "SharksParticipants" (
    "Id", "FplEntryId", "Name", "TeamName", "Status",
    "JoinedSeason", "JoinedGameweek", "CreatedAt", "ApprovedAt")
SELECT
    gen_random_uuid(), manager.entry_id, manager.name, manager.team, 'approved',
    '2026/27', 1, now(), now()
FROM (VALUES
    (99000001, 'Ada Rivers', 'Net Results'),
    (99000002, 'Ben Stone', 'Offside Story'),
    (99000003, 'Cleo Field', 'Corner Kings'),
    (99000004, 'Dan Brook', 'Extra Timers'),
    (99000005, 'Efe Marsh', 'Volley Good'),
    (99000006, 'Fay Woods', 'Top Bins FC'),
    (99000007, 'Gus Hill', 'Nutmeg Nation'),
    (99000008, 'Hana Lake', 'Sunday Legends'),
    (99000009, 'Ian Frost', 'Park The Bus'),
    (99000010, 'Jo Bell', 'Injury Time XI'),
    (99000011, 'Kai Page', 'The Red Cards'),
    (99000012, 'Lena Reed', 'Golden Boots'),
    (99000013, 'Max Snow', 'Half Time Tea'),
    (99000014, 'Nia Vale', 'Goal Diggers'),
    (99000015, 'Omar West', 'Clean Sheets Co'),
    (99000016, 'Pia North', 'Tiki Taka Boom'),
    (99000017, 'Quin Swift', 'The Overlaps'),
    (99000018, 'Ria Banks', 'Dugout Dreams'),
    (99000019, 'Sam Cross', 'Final Whistle'),
    (99000020, 'Tess Lane', 'Route One Rovers'),
    (99000021, 'Uma Moor', 'Back Post Boys'),
    (99000022, 'Vic Glass', 'Stoppage Stars'),
    (99000023, 'Wes Shore', 'Panenka Club'),
    (99000024, 'Xena Byrd', 'Midfield Maestros'),
    (99000025, 'Yan Flint', 'Long Ball Lads'),
    (99000026, 'Zoe Holt', 'Captain Obvious'),
    (99000027, 'Alba Rowe', 'Bench Warmers'),
    (99000028, 'Bo Dune', 'Set Piece Society'),
    (99000029, 'Cy Peak', 'The Underdogs'),
    (99000030, 'Dee Wynn', 'Free Kick Frenzy'),
    (99000031, 'Eli Ash', 'Away Day Army')
) AS manager (entry_id, name, team)
-- Never add made-up people to a database that already has real members.
WHERE NOT EXISTS (
    SELECT 1 FROM "SharksParticipants"
    WHERE "Status" = 'approved' AND "FplEntryId" NOT BETWEEN 99000001 AND 99000031)
ON CONFLICT ("FplEntryId") DO UPDATE SET
    "Name" = EXCLUDED."Name",
    "TeamName" = EXCLUDED."TeamName",
    "Status" = EXCLUDED."Status",
    "JoinedSeason" = EXCLUDED."JoinedSeason",
    "JoinedGameweek" = EXCLUDED."JoinedGameweek",
    "ApprovedAt" = EXCLUDED."ApprovedAt"
WHERE "SharksParticipants"."Name" = '';

COMMIT;

-- STEP 3: look at the result. Expect 31 or more approved members.
SELECT "Status", count(*) FROM "SharksParticipants" GROUP BY "Status";
