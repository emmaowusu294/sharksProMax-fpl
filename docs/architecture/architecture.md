# Architecture

## The big picture

```text
Browser
   |
   v
Website (Next.js on Vercel)
   |   passes /api/... on to the API
   v
API (.NET on Azure) ----> FPL (unofficial public API)
   |
   v
Database (PostgreSQL on Neon)
```

Leaderboards use saved results first, and ask FPL only for gameweeks that are
not saved yet. If FPL is down, they show only saved results.

## API projects

| Project          | What is inside                                                 |
| ---------------- | -------------------------------------------------------------- |
| `API`            | Endpoints, login, limits, settings                             |
| `Application`    | Scoring rules and the shapes of the data we return             |
| `Infrastructure` | Calls to FPL, the cache and the database                       |
| `Domain`         | The database tables as C# classes                              |

The scoring is one small class, `Application/Scoring/SharksScoring.cs`. It has
no database or web calls, so it is easy to test.

## Endpoints

| Endpoint                         | Who    | What it returns                      |
| -------------------------------- | ------ | ------------------------------------ |
| `GET /api/gameweeks`             | Anyone | All gameweeks                        |
| `GET /api/gameweeks/current`     | Anyone | The active gameweek and its deadline |
| `GET /api/gameweeks/leaderboard` | Anyone | Newest scores with every deduction   |
| `GET /api/gameweeks/live`        | Anyone | Live scores, players and matches of the newest gameweek |
| `GET /api/gameweeks/next/entries` | Anyone | Who is in for the next gameweek     |
| `GET /api/gameweeks/{n}/leaderboard` | Anyone | The same for one gameweek        |
| `GET /api/gameweeks/{n}/teams?entryIds=1` | Anyone | The players of one or two teams. Without `{n}`: the newest gameweek |
| `GET /api/gameweeks/{n}/owners`  | Anyone | How many teams have each player, after the deadline |
| `GET /api/leaderboards/season`   | Anyone | Season table                         |
| `GET /api/leaderboards/months/{name}` | Anyone | Month table                     |
| `GET /api/seasons/winners?season=2026/27` | Anyone | Every winner of a season. Without a season: the newest |
| `GET /api/seasons/break`         | Anyone | Last season's top 3, only while no season is being played |
| `GET /api/seasons/memory`        | Anyone | Everything saved this season, for the season stories |
| `GET /api/seasons/memory/version` | Anyone | Which saved gameweek the season stories are from |
| `GET /api/seasons/facts-version` | Anyone | Changes when saved data changes |
| `GET /api/members/{entryId}`     | Anyone | One member's page                    |
| `POST /api/members/join`         | Anyone | Asks to join                         |
| `GET /api/gameweeks/{n}/fixtures`| Anyone | Fixtures for gameweek 1 to 38        |
| `GET /api/fpl/managers`          | Anyone | Names and teams in the league        |
| `POST /api/admin/login`          | Anyone | Sets the login cookie                |
| `POST /api/admin/logout`         | Anyone | Removes the login cookie             |
| `GET /api/admin/me`              | Admin  | Checks the login                     |
| `/api/admin/members`             | Admin  | List, approve, refuse and remove members |
| `/api/admin/entries/{n}`         | Admin  | Read and save who is in              |
| `/api/admin/results`             | Admin  | See and save finished gameweeks      |
| `GET /api/admin/results/corrections` | Admin | What FPL changed after we saved it |
| `POST /api/admin/results/{n}/again` | Admin | Replaces the saved copy of one gameweek |

## Remembering FPL answers

| Data                    | Kept for                                                         |
| ----------------------- | ---------------------------------------------------------------- |
| Gameweeks, teams        | 5 minutes                                                        |
| Fixtures                | 60 seconds during matches, up to 15 minutes before, 1 hour after, 1 day for old ones |
| Teams of a gameweek     | 7 days after the deadline, asked again when FPL makes substitutions |
| Points of every player  | Like fixtures during a gameweek, 7 days when it is final          |
| Scores                  | 5 minutes, until we save them in the database                     |

If many visitors ask at once, only one call goes to FPL. A call that takes
longer than 10 seconds is stopped. We make at most 4 calls at a time, and when
FPL is down we leave it alone for 30 seconds.

## Saving results

While the API is running, it checks every 15 minutes if FPL has marked a new
gameweek final, and saves the scores and the pitches. The admin can also do it
with a button. Saving again changes nothing.

Only one copy of the API can save a gameweek at a time. When Azure stops the API
in the middle of a save, the database throws the unfinished work away after 20
seconds. One gameweek that fails never stops the others: the admin sees why in
plain words, and the full error is in the API log.

A pitch is saved only when its players add up to the saved score. Finished
gameweeks open from this copy, and from FPL when a team is missing in it. Both go
through the same code, `TeamService`, so they look the same.

If FPL corrects a finished gameweek later, Admin > Results shows what changed. We
never replace saved scores by ourselves, because the winner can change with them.

## Stories

The API sends facts, and the website writes the stories from them. A story type
has two parts: a function that looks for it in the data, and at least 4 ways to
say it.

| Stories  | Code                    | About                                   |
| -------- | ----------------------- | --------------------------------------- |
| Weekly   | `src/lib/stories/`      | One gameweek                            |
| Live     | `src/lib/live/`         | The matches that are being played       |
| Season   | `src/lib/season/kinds/` | Everything saved since the first gameweek |

The tests work out the facts of every type a second time, from the raw scores and
without the app's own helpers. A type without such a second calculation fails the
tests.

## Admin login

- The website passes API calls on through its own address, so the login cookie
  belongs to our site. iPhones block cookies from other sites.
- Each visitor gets 5 tries every 15 minutes.
- Azure only sees Vercel's address, so the website sends the visitor's address
  in a header, together with a secret key. The API ignores that header if the
  key is wrong.
- As a backup, 30 wrong codes from everyone together stops all logins for the
  rest of that 15 minutes. People who are already logged in are not affected.
- These counts are in memory, so they start again when the API restarts.
