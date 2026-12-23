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

-- STEP 2: add the 31 managers in the league as approved members.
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
    (4762903, 'A Audacity', 'stero'),
    (5255844, 'Abraham Nkrumah', 'LiveLoveCare'),
    (1778291, 'Akin Dele', 'Beautiful Pain'),
    (2198364, 'AN XiEtY', 'ANGRY BIRDS'),
    (8524940, 'Caleb Bright', 'Ajala Fc'),
    (7473968, 'Daniel Reinhold', '11:11'),
    (235598, 'Danny B', 'LIPOOL'),
    (7377047, 'Derrick Asante', 'Saints'),
    (5715394, 'Emmanuel Asare', 'Team M'),
    (5860203, 'Emmanuel Kwao', 'Success SC'),
    (5914385, 'Emmanuel Owusu', 'The Blacklist'),
    (3532437, 'Fazkid dioR', 'We United ❤️�'),
    (5650283, 'FPL ETHAN', 'Go Hard or Go Home'),
    (6532704, 'Frank Koranteng', 'lokko fc'),
    (5669287, 'Gabriel Kofi Okyere', 'MasterMind'),
    (1966580, 'Hudeen Ayubi', 'Deen_11'),
    (6365517, 'Ibrahim Sualihu', 'Star Light Fc'),
    (2191241, 'IG - -lichmondo', 'Can U Spell Svolazi'),
    (592947, 'Junoir Israel', 'Junior kormla'),
    (298961, 'Kenzie Gunner', 'Go Eze On Mee'),
    (6900173, 'Kvng Moriarty', 'A-Team'),
    (2888918, 'Kwame Biney', 'B1N£Y F.C'),
    (4592301, 'Lific Turbo', 'ingrams_bro1_fc'),
    (8066875, 'Michael Atsu', 'Mickeyyy United'),
    (25801, 'P Acheampong', 'REIGN FC'),
    (1631327, 'Psykho Psykho', 'Blue Film FC'),
    (2122713, 'Slime T.Duke', 's. soldiers'),
    (9153800, 'Theophilus Bredu', 'TEO FT'),
    (6790847, 'Wilfred Obeng', 'Mula'),
    (4058372, 'You go cry Best', 'mimie and jay'),
    (5712003, '𝐵𝓁𝒶𝒸𝓀 The Better United', 'BTB United')
) AS manager (entry_id, name, team)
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
