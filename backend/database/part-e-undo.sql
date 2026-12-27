-- UNDO PART E.
--
-- Set Notifications__Mode to Off on Azure before you run this.
--
-- This deletes the list of phones, so everybody has to turn notifications on
-- again. It does not touch members, scores, entries or pitches.
-- Safe to run twice.

BEGIN;

DROP TABLE IF EXISTS "PushPhones";
DROP TABLE IF EXISTS "PushSent";

DELETE FROM "__EFMigrationsHistory"
WHERE "MigrationId" LIKE '%_AddNotifications';

COMMIT;
