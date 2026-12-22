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

## Provisional scores

A score is provisional until FPL marks the gameweek final. It is also
provisional if we could not load something we need. We leave the score empty
instead of guessing.
