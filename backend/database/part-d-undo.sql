-- UNDO PART D.
--
-- WARNING: this deletes the saved pitches. While the season runs they can be
-- saved again from FPL. After FPL has reset they are gone for ever. So make a
-- backup first (see part-d.sql), and put the old API back before you run this.
--
-- It does not touch members, scores, entries or the "Payments" table.
-- Safe to run twice.

BEGIN;

DROP TABLE IF EXISTS "SavedPicks";
DROP TABLE IF EXISTS "SavedTeams";
DROP TABLE IF EXISTS "SavedPlayers";

DELETE FROM "__EFMigrationsHistory"
WHERE "MigrationId" LIKE '%_AddSavedPitches';

COMMIT;
