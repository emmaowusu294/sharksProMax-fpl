# Sharks Pro Max

A website for our Fantasy Premier League (FPL) league, The Sharks Pro Max.
It shows the league table with our own scoring rules, the fixtures and live
match details.

**Live:** https://sharkspromax.vercel.app
**Code:** https://github.com/emmaowusu294/sharksProMax-fpl

## What it does

- Leaderboards for each gameweek, month and season, with Sharks scoring
- The weekly winner, chosen from the people who are in that week
- A page for each member: weekly points, rank, captain and chips
- Fixtures, scores, goals and assists for every gameweek
- Saved results, so the tables still work when FPL is down
- Flyers for WhatsApp, made from the real stories and scores
- Admin pages for members, weekly entries and results

Members do not log in. "This is me" only remembers your team on your phone.

## Sharks scoring

```text
Sharks points = FPL points
              - transfer cost
              - Triple Captain extra
              - Bench Boost points
```

The full rules are in [docs/requirements/business-rules.md](docs/requirements/business-rules.md).

## How it is built

| Part     | Made with                  | Runs on           |
| -------- | -------------------------- | ----------------- |
| Website  | Next.js, TypeScript        | Vercel            |
| API      | ASP.NET Core (.NET 10), C# | Azure App Service |
| Database | PostgreSQL                 | Neon              |

```text
Browser -> Website (Vercel) -> API (Azure) -> FPL
```

The browser never talks to Azure directly. See
[docs/architecture/architecture.md](docs/architecture/architecture.md).

## Run it on your computer

You need Node 22, the .NET 10 SDK and PostgreSQL.

```bash
git clone https://github.com/emmaowusu294/sharksProMax-fpl.git
```

**1. Set the API secrets** (once, from `backend/src/SharksProMax.API`):

```bash
dotnet user-secrets set "Admin:AccessCode" "any-code-for-testing"
dotnet user-secrets set "ConnectionStrings:DevelopmentConnection" "Host=localhost;Port=5432;Database=sharks_dev;Username=postgres;Password=YOUR_PASSWORD"
```

**2. Prepare the local database** (from `backend`). This creates `sharks_dev`
and its tables:

```bash
dotnet ef database update --project src/SharksProMax.Infrastructure --startup-project src/SharksProMax.API
```

Then open `backend/database/part-c.sql` in pgAdmin, on `sharks_dev`, and run it.
It adds the league managers as members.

**3. Start the API** (from `backend/src/SharksProMax.API`):

```bash
dotnet run --launch-profile http
```

**4. Start the website** (from `frontend/sharks-pro-max`). Create `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5157
```

Then:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

### The development database

On your computer the API uses `ConnectionStrings:DevelopmentConnection`. It
never uses `DefaultConnection`, which is the live database, and it **refuses to
start** if both point at the same host.

`dotnet ef` follows the same rule, so it cannot change the live database. For
the live one we run a checked SQL script by hand in Neon.

## Settings

| Where  | Name                                   | What it is                                    |
| ------ | -------------------------------------- | --------------------------------------------- |
| Azure  | `ConnectionStrings__DefaultConnection` | The live database                             |
| Azure  | `Admin__AccessCode`                    | The admin login code                          |
| Azure  | `Fpl__LeagueId`                        | Our FPL league. Optional, `1289160` when empty |
| Azure  | `Proxy__Secret`                        | Shared key. Must match Vercel                 |
| Vercel | `SHARKS_PROXY_SECRET`                  | The same shared key                           |
| Vercel | `NEXT_PUBLIC_API_URL`                  | The API address                               |
| Vercel | `NEXT_PUBLIC_GA_ID`                    | Google Analytics. Optional                    |

Never commit secrets, `.env` files or Azure log downloads. This repo is public.

## Tests

From `backend`:

```bash
dotnet test SharksProMax.slnx
```

The tests use a fake FPL. Some also use your local `sharks_dev` database. Each
one works in its own temporary corner and cleans up, so your own data is safe.
They refuse to run on any other host or database.

## Deploying

Pushing to `main` deploys the website on Vercel. If `backend/` changed, it also
deploys the API to Azure. When everything changes, go in this order: database
script, API, website. Wait for each one to finish.

## License

Private and proprietary. Do not copy or reuse without permission.
