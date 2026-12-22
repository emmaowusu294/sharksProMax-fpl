# Sharks Pro Max

A website for our Fantasy Premier League (FPL) league, The Sharks Pro Max.
It shows the league table with our own scoring rules, the fixtures and live
match details.

**Live:** https://sharkspromax.vercel.app

## What it does

- Leaderboard for the latest gameweek, worked out with Sharks scoring
- Fixtures, scores, goals and assists for every gameweek
- A login for the admin (member management is coming)

There are no member accounts. Everything visitors see comes from FPL.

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

You need Node 22 and the .NET 10 SDK.

**1. Set the API secrets** (once, from `backend/src/SharksProMax.API`):

```bash
dotnet user-secrets set "Admin:AccessCode" "any-code-for-testing"
```

**2. Start the API** (from the same folder):

```bash
dotnet run --launch-profile http
```

**3. Start the website** (from `frontend/sharks-pro-max`). Create `.env.local`:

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

The default is a PostgreSQL on your own computer. To use a separate Neon branch:

```bash
dotnet user-secrets set "ConnectionStrings:DevelopmentConnection" "Host=...;Database=...;Username=...;Password=..."
dotnet user-secrets set "Database:ProductionHost" "the-live-host-name"
```

## Settings

| Where  | Name                                   | What it is                                    |
| ------ | -------------------------------------- | --------------------------------------------- |
| Azure  | `ConnectionStrings__DefaultConnection` | The live database                             |
| Azure  | `Admin__AccessCode`                    | The admin login code                          |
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

The tests use a fake FPL and a made-up database address, so they are safe to
run at any time.

## Deploying

Pushing to `main` deploys the website on Vercel. If `backend/` changed, it also
deploys the API to Azure. When both change, push the API first, wait until it is
live, then push the website.

## License

Private and proprietary. Do not copy or reuse without permission.
