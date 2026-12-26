# Business rules

## The league

- One FPL league: The Sharks Pro Max, league ID 1289160.
- FPL decides who is in the league and gives us the raw points.
- A season has gameweeks 1 to 38.

## Weekly score

```text
Sharks points = FPL points
              - transfer cost
              - Triple Captain extra
              - Bench Boost points
```

| Rule           | What we take off                                                           |
| -------------- | -------------------------------------------------------------------------- |
| Transfers      | The points FPL charged. Saved free transfers cost nothing                  |
| Triple Captain | The tripled player's points once, so 3x becomes 2x                         |
| Bench Boost    | The points of the 4 bench players                                          |
| Wildcard       | Nothing                                                                    |
| Free Hit       | Nothing                                                                    |

- If the captain did not play and the vice-captain was tripled, we use the
  vice-captain's points.
- Example: 92 FPL points - 12 Triple Captain - 4 transfers = 76.

## Season score

The season score is all weekly Sharks points added together. We do not start
from FPL's own total, because FPL has already taken transfer costs off it.

## Ranking

- Only Sharks points decide the rank.
- Equal points share a rank, and the next rank is skipped: 1st, 1st, 3rd.

## Weekly entries and the winner

- An admin ticks who is in for each gameweek.
- The winner is the entrant with the most Sharks points. Entrants who tie share
  the win.
- Someone who is not in can be top of "Everyone", but cannot win the week.
- If nobody is ticked yet, the site says "Entries not confirmed yet" and names
  no winner.
- The winner is final only after FPL marks the gameweek final.
- Changing the list after the deadline needs a confirmation, and the time is
  recorded.

## Members

- A person finds their team in our FPL league and asks to join. An admin
  approves them.
- Month and season tables include every approved member.
- A new member counts from the first deadline after they were approved. Earlier
  gameweeks count as 0, with a note. The same is true for weeks before someone
  had an FPL team.
- Removing a member hides them, but keeps their old results and wins.
- When someone comes back, the admin chooses:
  - **Restore** (the default): they keep their first gameweek and all their old
    scores. Weeks while they were away count too. If they were started fresh
    before, the weeks before that stay 0.
  - **Start fresh:** they count from the next deadline. Earlier weeks are 0 in
    the month and season tables. Weeks they were in keep their real score in the
    gameweek table, so an old win never moves to someone else.

## Saved results

A gameweek is saved after FPL marks it final. A saved score never changes by
itself. If FPL corrects the gameweek later, an admin sees it and can save it again.

## Provisional scores

A score is provisional until FPL marks the gameweek final. It is also
provisional if we could not load something we need. We leave the score empty
instead of guessing.
