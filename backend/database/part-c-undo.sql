-- UNDO PART C.
--
-- WARNING: this deletes all saved results, weekly entries, member names and
-- member statuses. Make a backup first, and put the old API back first.
--
-- It does not touch the "Payments" table. The rows in "SharksParticipants"
-- stay, with only the columns they had before Part C.
-- Safe to run twice.

BEGIN;

DROP TABLE IF EXISTS "GameweekEntries";
DROP TABLE IF EXISTS "GameweekResults";

ALTER TABLE "SharksParticipants"
    DROP COLUMN IF EXISTS "Name",
    DROP COLUMN IF EXISTS "TeamName",
    DROP COLUMN IF EXISTS "Status",
    DROP COLUMN IF EXISTS "JoinedSeason",
    DROP COLUMN IF EXISTS "JoinedGameweek",
    DROP COLUMN IF EXISTS "RequestedAt",
    DROP COLUMN IF EXISTS "ApprovedAt",
    DROP COLUMN IF EXISTS "RemovedAt";

DELETE FROM "__EFMigrationsHistory"
WHERE "MigrationId" LIKE '%_AddMembersResultsAndEntries';

COMMIT;
