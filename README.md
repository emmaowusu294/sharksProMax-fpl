# Sharks Pro Max

**A mobile-first website that runs a private fantasy football league: our own
scoring rules, live tables, and stories written from the real results.**

**[Open the live site](https://sharkspromax.vercel.app)**

| Home, during a match | The table | Stories | A flyer to share |
| :---: | :---: | :---: | :---: |
| ![Home page with my score, my place and my team on a pitch](docs/images/home.png) | ![The table of the gameweek with every team's points](docs/images/table.png) | ![Stories about my team, written from the scores](docs/images/stories.png) | ![A flyer with a team's score, place and captain](docs/images/flyer.png) |

*Everything in these pictures is made up: members, footballers and scores.*

## The problem

Fantasy Premier League (FPL) is a game where you pick real footballers and earn
points from their real matches. Each round of matches is called a gameweek.

Our community has 31 members and its own scoring rules. FPL does not know those
rules, so the table on FPL is not our table.

Sharks Pro Max closes that gap. It reads the scores from FPL, applies our rules,
shows the winner, and keeps every result.

## What it does

- **Tables** for each gameweek, month and season, with every deduction explained
- **Live scores** that update by themselves during matches
- **Pitch view** of any member's team, with the points of each player
- **Compare** two teams and see which players make the difference
- **Stories:** about 300 types, all written from real data by rules in the code
- **Flyers:** turn a story, a result or a team into a picture to share
- **Notifications** on Android and iPhone: the deadline, the winner and the best stories
- **Admin** pages to approve members, mark who is in, and save results

Members need no account. The site is made for phones first, and it can be added to
the Home Screen.

## How it fits together

```mermaid
flowchart LR
    Phone([Phone]) --> Web["Website<br/>Next.js on Vercel"]
    Web --> API["API<br/>.NET on Azure"]
    API --> DB[("Database<br/>PostgreSQL on Neon")]
    API --> FPL["FPL API<br/>football data"]
```

The phone only talks to the website, and the website passes calls on to the API.
More in [Architecture](docs/architecture/architecture.md).

## Tech stack

| Tool                     | Why                                                                        |
| ------------------------ | -------------------------------------------------------------------------- |
| Next.js and TypeScript   | Pages and server code in one project, with types that catch mistakes early |
| Tailwind CSS             | One set of colours and sizes for every page                                |
| ASP.NET Core (.NET 10)   | Background jobs, login limits and strict types for the scoring             |
| Entity Framework Core    | Database changes are written as code and kept in Git                       |
| PostgreSQL               | Transactions and locks, so a result is saved completely or not at all      |
| Vercel, Azure and Neon   | Managed hosting, so there are no servers to look after                     |
| GitHub Actions           | Deploys the API when its code changes on `main`                            |

## Interesting problems

**1. Scoring that never guesses.**
Our rules take off points that FPL gives for transfers and for two special moves,
Triple Captain and Bench Boost. All of it is in
[one small class](backend/src/SharksProMax.Application/Scoring/SharksScoring.cs)
with no database and no web calls. If one number is missing, the score is
"unknown" and not zero.

**2. Live updates without too many FPL calls.**
All visitors share [one cache](backend/src/SharksProMax.Infrastructure/Fpl/FplCache.cs).
If 50 people open the site at once, FPL gets the same calls as for one person, and
a test checks that. Live data is kept for 60 seconds during a match and longer
when nothing is happening. We make
[at most 4 calls at a time](backend/src/SharksProMax.Infrastructure/Fpl/FplHealth.cs),
and stop asking for 30 seconds when FPL is down.

**3. Saving results safely.**
The API can restart in the middle of a save, or two copies can save at once. Each
save is one transaction with
[a database lock](backend/src/SharksProMax.Infrastructure/Results/SaveLock.cs),
and unfinished work is thrown away after 20 seconds. Saving again changes nothing.
If FPL corrects a score later, an admin sees the difference and decides.

**4. Hiding teams before the deadline.**
Nobody may see a rival's new team early. The API
[refuses the request](backend/src/SharksProMax.Infrastructure/Teams/TeamService.cs)
until the gameweek has started, so hiding does not depend on the website.

**5. Proving that the stories are true.**
A story can read well and still be wrong. For every story type, the tests work out
the facts [a second time](frontend/sharks-pro-max/src/lib/season/season.raw.mjs)
with separate code, and compare. The season stories are checked on 320 made-up
seasons. A new type without this second check fails the tests.

## Testing

| What                                                                 | Command                                                     |
| -------------------------------------------------------------------- | ----------------------------------------------------------- |
| **API:** scoring, login limits, saving, FPL being down, old seasons  | `dotnet test backend/SharksProMax.slnx`                     |
| **Website:** stories, live scores, pitch, flyers and names           | `npm test`, in `frontend/sharks-pro-max`                    |

The API tests never call the real FPL. Some use the local database from the steps
below. They work in a temporary corner of it and clean up afterwards.

On a slow computer the API tests can block each other and one can time out. Then
run them one after the other:
`dotnet test backend/SharksProMax.slnx -- xUnit.ParallelizeTestCollections=false`

## Run it on your computer

You need Git, [Node 22](https://nodejs.org), the
[.NET 10 SDK](https://dotnet.microsoft.com/download) or newer, and
[PostgreSQL](https://www.postgresql.org/download/). The commands work in
PowerShell and Bash.

**1. Get the code and the tools**

```bash
git clone https://github.com/emmaowusu294/sharksProMax-fpl.git
cd sharksProMax-fpl
dotnet tool install --global dotnet-ef
dotnet restore backend/SharksProMax.slnx
```

**2. Add your settings**

```bash
cp backend/secrets.example.json backend/secrets.local.json
cp frontend/sharks-pro-max/.env.example frontend/sharks-pro-max/.env.local
```

Open `backend/secrets.local.json`. Fill in any admin code, your local PostgreSQL
password, and the number of an FPL league. Then load it:

```bash
cat backend/secrets.local.json | dotnet user-secrets set --project backend/src/SharksProMax.API
```

Git ignores both new files.

**3. Create the database** `sharks_dev` and its tables

```bash
dotnet ef database update --project backend/src/SharksProMax.Infrastructure --startup-project backend/src/SharksProMax.API
```

**4. Start the API**

```bash
dotnet run --project backend/src/SharksProMax.API --launch-profile http
```

**5. Start the website**, in a second terminal

```bash
cd frontend/sharks-pro-max
npm install
npm run dev
```

**6. Add a member.** Open http://localhost:3000/join and pick a team. Then log in at
http://localhost:3000/admin with your code, and approve it under Members.

All settings, and how deploying works, are in [Development](docs/development.md).

## What I would improve next

- Follow a member from one season to the next, because FPL gives everyone a new
  number each summer. The [design](docs/decisions/linking-seasons.md) is ready.
- Run all tests in GitHub Actions before every deploy.
- Give each admin their own login. Today there is one shared code.
- Add tests that click through the pages in a real browser.

## More documents

- [Architecture](docs/architecture/architecture.md): endpoints, cache, saving and login
- [Business rules](docs/requirements/business-rules.md): scoring, ranking and members
- [Requirements](docs/requirements/requirements.md): what the site must always do
- [Data model](docs/domain/domain-model.md): the database tables
- [Development](docs/development.md): settings, databases and deploying

## About me

I am **Emmanuel Owusu**, a final-year Computer Science student at KNUST in Ghana.
See more of my work at [emmanuelowusu.dev](https://emmanuelowusu.dev).

---

Sharks Pro Max is not connected to the Premier League or FPL. The code is public to
read. Please ask before you reuse it.
