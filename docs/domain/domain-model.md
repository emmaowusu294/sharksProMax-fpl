# Data model

## Calculated, not saved

These are worked out from FPL data each time and kept in memory for a few
minutes.

- **Gameweek:** number, deadline, and whether FPL has marked it final.
- **Fixture:** two teams, kick-off time, score, goals and assists.
- **Leaderboard entry:** one manager in one gameweek. It has FPL points,
  transfer cost, Triple Captain extra, Bench Boost points, Sharks points, rank,
  chip, and whether it is provisional.

## Saved in the database

| Table                | Status                                                       |
| -------------------- | ------------------------------------------------------------ |
| `SharksParticipants` | Ready for member management. Not used yet                    |
| `Payments`           | Archive of an old feature. Nothing in the app reads or adds to it |

Keep the archive table and its migrations. Do not delete them.
