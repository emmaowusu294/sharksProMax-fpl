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

The database is not used by any page yet. It holds old records, and saved
results and members will use it next.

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
| `GET /api/gameweeks/leaderboard` | Anyone | Latest scores with every deduction   |
| `GET /api/gameweeks/{n}/fixtures`| Anyone | Fixtures for gameweek 1 to 38        |
| `GET /api/fpl/managers`          | Anyone | Names and teams in the league        |
| `POST /api/admin/login`          | Anyone | Sets the login cookie                |
| `POST /api/admin/logout`         | Anyone | Removes the login cookie             |
| `GET /api/admin/me`              | Admin  | Checks the login                     |

## Remembering FPL answers

| Data                    | Kept for                                                         |
| ----------------------- | ---------------------------------------------------------------- |
| Gameweeks, teams        | 5 minutes                                                        |
| Fixtures                | 60 seconds during matches, up to 15 minutes before, 1 hour after |
| Leaderboard             | 5 minutes, or 30 minutes when final                              |

If many visitors ask at once, only one call goes to FPL. A call that takes
longer than 10 seconds is stopped.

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
