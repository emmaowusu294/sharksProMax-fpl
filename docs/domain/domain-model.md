# Data model

## From FPL

These are kept in memory for a few minutes.

- **Gameweek:** number, deadline, and whether FPL has marked it final.
- **Fixture:** two teams, kick-off time, score, goals and assists.

Ranks, month totals and season totals are worked out each time. We never save
them.

## Saved in the database

| Table                | What it holds                                                |
| -------------------- | ------------------------------------------------------------ |
| `SharksParticipants` | Members: name, team, status (pending, approved or removed), dates, and the first gameweek that counts |
| `GameweekResults`    | One final score for each member in each gameweek, with every deduction, the chip and the captain |
| `GameweekEntries`    | Who is in for each gameweek, when they were ticked, and any change after the deadline |
| `SavedTeams`         | One team in one finished gameweek: chip and transfer cost    |
| `SavedPicks`         | The 15 players of that team: position, captain, vice-captain, who got the double points, and who came in for whom |
| `SavedPlayers`       | What a player did in that gameweek: name, club, role, points with the reasons, and match results |
| `PushPhones`         | Phones with notifications: address, keys, team and choices. Turning off deletes the row |
| `PushSent`           | Which message each phone had, so none comes twice            |
| `Payments`           | Archive of an old feature. Nothing in the app reads or adds to it |

Keep the archive table and its migrations. Do not delete them.
