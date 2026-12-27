# Sharks Pro Max: website

The Next.js, TypeScript and Tailwind website. How to run the whole project is in
the [main README](../../README.md#run-it-on-your-computer).

## Pages

| Address                          | What it shows                                |
| -------------------------------- | -------------------------------------------- |
| `/`                              | My week, my pitch, the top 3 and one story   |
| `/table`                         | Gameweek, month and season tables            |
| `/stories`                       | Every story of the week                      |
| `/gameweeks`, `/gameweeks/[id]`  | Fixtures and scores                          |
| `/members/[id]`                  | One member, with their team on a pitch       |
| `/compare`                       | Two teams next to each other                 |
| `/winners`                       | Gameweek and month winners                   |
| `/flyer`                         | Makes a picture to share                     |
| `/join`                          | Ask to join                                  |
| `/info`                          | About the community                          |
| `/admin`                         | Admin login, members, entries and results    |

## Structure

```text
src/
  app/            the pages, and two small server routes for the stories
  components/     one folder for each part of the site, and ui/ for shared pieces
  context/        shares the current gameweek with every page
  middleware.ts   passes /api/... on to the real API
  lib/
    stories/      weekly stories
    live/         live scores and live stories
    season/       season stories
    pitch/        teams on a pitch, and Compare
    flyers/       draws the flyers
    api.ts        calls to the API from the browser
    server-api.ts calls to the API from the server
    types.ts      shapes of the data the API returns
```

The tests are next to the code they check, in files called `*.test.mjs`.
