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
| `POST /api/notifications/status` | Anyone | Is it open, and what this phone chose |
| `POST /api/notifications/on`, `/change`, `/off` | The phone itself | Turns notifications on, changes them, or deletes the phone |
| `GET /api/admin/notifications`   | Admin  | The mode, and how many phones there are |
| `POST /api/admin/notifications/test` | Admin | A test, only to the phone that asks |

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

## Notifications

```text
every minute:  API --> is anything due? --> a row in PushSent --> Google, Apple or Mozilla --> phone
                |
                +--> /push-stories on the website, for the stories
```

- The API decides what is due and when (`Infrastructure/Notifications/Notifier.cs`).
  The website picks the stories (`src/lib/push/pick.ts`), so the story rules are
  only in one place. Only the types in `src/lib/push/strong.ts` may ring a phone,
  so a new type is never sent by itself. `words.ts` makes them clear without the
  page around them, and `mine.ts` finds who went past whom. That address only answers with the key that Vercel and Azure
  share.
- **Never twice.** The API first writes the row in `PushSent`, and sends after that.
  The database allows one row for each phone and message, so a restart or a second
  copy cannot send it again. If the API stops between the two, that one message is lost.
  When a push service clearly says no, the row goes away and the next check tries
  again, for about an hour. After silence we never try again. So a row means "sent",
  and not "arrived". The log has every answer, without the address of the phone.
- **Live news** waits 2 hours for a phone that is off, and says the time when it was
  true. After any message it is quiet for 45 minutes, or 15 for news about me.
- **Titles** have at most 14 letters, because a closed phone shows no more. The first
  sentence of the text has the full fact, and live news has it in the first 55 letters.
- **One event is one message.** "You're first!" and "You lost 1st" replace the other
  stories about the same move.
- **Quiet from 22:00 to 07:00**, Ghana time. A winner waits until 07:00. Old live
  news is dropped.
- A phone proves who it is with its own secret, which only that phone and our
  database know. Only addresses of real push services are accepted.
- A phone becomes an admin phone when it is turned on with the admin login.
- When a push service says that a phone is gone, we delete it.
- `public/sw.js` only shows messages. It keeps no pages and no scores.
- Without the tables or the keys, notifications are off and all the rest works.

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
