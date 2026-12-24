# Following a member into a new season

**Status:** a design. Nothing of this is built yet.

## The problem

Every summer FPL starts again. Everyone gets a **new team number**, and an old
number can go to a stranger. Our league gets a new ID too.

In our database a person is one row in `SharksParticipants` with one team
number. So next season the site does not know that team 111 and team 222 are the
same person.

Already safe today:

- Saved scores, entries and pitches carry their season.
- Old seasons show the names we saved, never a name from the new league.

Not safe yet: if the old members stay approved, the site asks FPL for their old
numbers in the new season. It could then save a stranger's score.

## The idea

Keep one row for each person, and give each person one team number **per season**.

| New table `SeasonTeams` | What it holds                        |
| ----------------------- | ------------------------------------ |
| `ParticipantId`         | The person                           |
| `Season`                | For example `2027/28`                |
| `FplEntryId`            | Their team number in that season     |
| `TeamName`              | Their team name in that season       |
| `LinkedAt`              | When an admin confirmed it           |

Two rules in the database:

- One person has at most one team in a season.
- One team number belongs to at most one person in a season.

Scores, entries and pitches already point to the person. They do not change.

## How the numbers get linked

1. FPL opens the new season. The admin changes `Fpl__LeagueId` on Azure.
2. A new admin page, "New season", lists every team in the new league.
3. Next to each team it **suggests** a person with the same FPL name.
4. The admin checks it and picks: this person, somebody else, or a new member.
5. Only teams that the admin confirmed count. We never link by ourselves,
   because two people can have the same name.
6. Whoever has no new team does not play this season. Their history stays.

## What changes in the code

- Every question to FPL uses the team number of the season that is being played.
- A person without a confirmed team in this season is left out of FPL calls.
- Links such as `/members/111` keep working for the season of that number.
- "This is me" is saved on the phone with the old number. The site asks again
  once a season.

## How to build it safely

1. Add the table, and copy today's numbers into it for `2026/27`.
2. Let the code read from the new table. Check that all scores stay the same.
3. Build the admin page.
4. Keep the old `FplEntryId` column until one full season went well.

Build this **before the first deadline of 2027/28**.

## If it is not ready in time

Do this after FPL has reset, before the first deadline:

1. Check that Admin > Results says "38 of 38" for scores and pitches. After the
   reset FPL deletes the old teams, so do this step **before** the summer.
2. Make a backup of the database.
3. Set `Fpl__LeagueId` to the new league.
4. Remove the old members in Admin > Members, and approve the new teams.

People then start as new members. Last season's winners and top 3 stay.
