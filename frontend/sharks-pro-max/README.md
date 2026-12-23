# Sharks Pro Max: website

The Next.js, TypeScript and Tailwind website for the Sharks Pro Max FPL
community.

## Getting started

You need Node 22.

Create a file called `.env.local` with the address of your API:

```bash
NEXT_PUBLIC_API_URL=http://localhost:5157
```

Then run:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Settings

- `NEXT_PUBLIC_API_URL`: the API the site talks to.
- `SHARKS_PROXY_SECRET`: shared key, the same as `Proxy__Secret` on Azure. Not
  needed on your computer.
- `NEXT_PUBLIC_GA_ID`: Google Analytics ID. Optional.

Never commit `.env` files.

## Pages

- `/`: leaderboard, fixtures and gameweeks
- `/gameweeks` and `/gameweeks/[id]`: fixtures for each gameweek
- `/info`: about the community
- `/admin`: admin login
- `/table`: gameweek, month and season tables
- `/members/[id]`: one member
- `/join`: ask to join
- `/admin/members`, `/admin/entries`, `/admin/results`: admin pages

## Structure

```
src/
  app/            pages
  components/
    layout/       header, bottom menu, footer
    home/         home page sections
    leaderboard/  leaderboards
    fixtures/     fixtures and match details
    gameweeks/    gameweek list
    members/      "find your team" search and the points chart
    ui/           small shared pieces
  context/        shares the current gameweek with every page
  middleware.ts   passes /api/... on to the real API
  lib/
    api.ts        calls to the API from the browser
    api-origin.ts the real API address
    server-api.ts calls to the API from the server
    types.ts      shapes of the data the API returns
```
