# Sharks Pro Max

The digital home of the Sharks Pro Max FPL competition — a Next.js (App
Router) + TypeScript + Tailwind frontend built entirely around the existing
backend API contract.

## Getting started

```bash
npm install
cp .env.local.example .env.local   # point at your local or production API
npm run dev
```

Open http://localhost:3000.

## Environment

`NEXT_PUBLIC_API_URL` controls which backend the frontend talks to:

- Local: `https://localhost:7037`
- Production: `https://sharks-pro-max-api.azurewebsites.net`

No other environment variables are required — there is no auth, no
third-party keys on the frontend, and no hardcoded backend URLs in
components.

## API surface used

Everything in this app is built strictly from the six endpoints the backend
already exposes:

- `GET /api/gameweeks/current`
- `GET /api/gameweeks`
- `GET /api/payments`
- `GET /api/payments?gameweek={id}`
- `GET /api/payments/{reference}`
- `POST /api/payments`

`src/lib/api.ts` is the single place that talks to the network. Nothing else
in the codebase calls `fetch` directly.

No fields (deadlines, winners, points, prize pools, standings, etc.) are
invented anywhere in the UI — only `id`/`name` for gameweeks and the
documented `Payment` shape are used, and amounts are always converted from
Paystack's minor units before display (`amount / 100`).

## Structure

```
src/
  app/                  routes (App Router)
  components/
    layout/             Header, BottomNavigation, Footer
    home/                Home page sections
    gameweeks/           Gameweeks list, card, history
    participants/        Participant list, row, search
    payments/            PaymentModal, PaymentForm
    ui/                  StatCard, StatusBadge, EmptyState, skeletons, ErrorState
  lib/
    api.ts               all backend calls
    types.ts             Gameweek / Payment types mirroring the API contract
    utils.ts             amount formatting, status helpers, public-participant mapping
```

## Design system

- **Palette** — deep plum background (`#0C0918`), a lifted purple surface
  (`#161027`), FPL cyan (`#2EE9E2`) as the single primary accent, and a
  muted lavender secondary (`#A78BFA`). Cyan is used sparingly — for the
  primary CTA, the current-gameweek badge, and stat highlights — not as a
  wash across the whole page.
- **Type** — Sora for display/headlines, Inter for body copy, and JetBrains
  Mono for anything numeric (stat values, gameweek badges, participant
  numbering) to give figures a scoreboard feel.
- **Signature element** — the "scoreboard digit": stat and score-like
  numbers render in tabular mono type with a thin animated cyan underline,
  echoing a stadium scoreboard ticking over. A small shark-fin shape (a
  simple clipped triangle) is used once, as a quiet section divider on the
  community CTA — not as decoration everywhere.
- **Mobile-first** — bottom tab navigation (Home / Gameweeks / Players /
  Info) on small screens, replaced by a top nav on desktop (`md:` and up).
  Payment is a bottom-sheet on mobile and a centered modal on desktop, not
  a permanent homepage section.

## Notes on data handling

- A payment only counts as a confirmed participant when
  `status.toLowerCase() === "success"`.
- The public participant list only ever renders `name`, `fplTeamName`, and
  `status` — email, phone, reference, and Paystack ID never reach the
  public UI (see `toPublicParticipant` in `lib/utils.ts`).
- Every data section (hero, stats, participants, gameweek list, gameweek
  history) has its own loading skeleton, empty state, and error state with
  retry — one section failing does not take down the page.
