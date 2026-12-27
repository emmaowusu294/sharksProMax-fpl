# Settings, databases and deploying

How to run the project the first time is in the [README](../README.md). This page
has the details.

## Settings

| Where  | Name                                   | What it is                                         |
| ------ | -------------------------------------- | -------------------------------------------------- |
| Azure  | `ConnectionStrings__DefaultConnection` | The live database                                  |
| Azure  | `Admin__AccessCode`                    | The admin login code                               |
| Azure  | `Fpl__LeagueId`                        | The FPL league. Optional, `1289160` when empty     |
| Azure  | `Proxy__Secret`                        | Shared key. Must match Vercel                      |
| Azure  | `Live__Enabled`                        | Optional. `false` switches live data off           |
| Azure  | `SeasonStories__Enabled`               | Optional. `false` switches the season stories off  |
| Vercel | `SHARKS_PROXY_SECRET`                  | The same shared key                                |
| Vercel | `NEXT_PUBLIC_API_URL`                  | The API address                                    |
| Vercel | `NEXT_PUBLIC_GA_ID`                    | Google Analytics. Optional                         |

On your own computer the same settings come from two places:

- **API:** .NET user secrets, filled from `backend/secrets.example.json`.
- **Website:** `.env.local`, copied from `.env.example`.

Never commit secrets, `.env` files or Azure log downloads. This repo is public.

## The development database

On your computer the API uses `ConnectionStrings:DevelopmentConnection`. It
never uses `DefaultConnection`, which is the live database.

- A database on this computer is always allowed.
- For any other host, the API must know the live host (`Database:ProductionHost`
  or `DefaultConnection`). It **refuses to start** if both are the same, or if it
  cannot check.

`dotnet ef` follows the same rule, so it cannot change the live database. For the
live one we run a checked SQL script from `backend/database` by hand.

## The tests and your database

The integration tests use a fake FPL, so they never use the internet. Some also
use your local `sharks_dev`. Each of those makes its own temporary schema and
deletes it afterwards, so your own tables are not touched. They refuse to run on
any other host or database.

## Deploying

Pushing to `main` deploys the website on Vercel. If `backend/` changed, a GitHub
Action also deploys the API to Azure.

When everything changes, go in this order, and wait for each one to finish:

1. Database script
2. API
3. Website
