// Which stories are strong enough to ring a phone. A type that is not here stays
// on the Stories page and is never sent. So a new type is never sent by itself.

// About one finished gameweek: a surprise, a big number, or something that hurt.
export const ABOUT_ONE_WEEK = new Set([
  // Transfers that went very well or very badly.
  "sold-scored", "signing-hit", "passed-on", "transfer-cost-place",
  // The bench and the captain.
  "one-swap-away", "bench-place", "big-one-on-bench", "wrong-captain", "bold-right", "bold-wrong",
  // Scores.
  "season-high", "my-form", "big-jump", "first-over", "big-week-over-neighbour", "last-day-hero", "club-feast", "run-ended",
  // Players.
  "hat-trick", "season-haul", "ignored",
]);

// Something that changed in the season, or a long run.
export const ABOUT_THE_SEASON = new Set([
  "new-season-leader", "season-gap-closing", "passed-at-last", "chasing-down",
  "best-then-worst", "hot-armband", "scoring-run", "got-away", "month-over", "month-last-chance",
]);

// These get words of their own in words.ts.
export const LIVE = new Set([
  "lead-change", "fallen-leader", "last-man", "captain-v-captain", "goals", "my-bench-coming",
]);
// Who is first. This comes after what is about me and my rival, and before the rest.
export const ABOUT_THE_LEAD = new Set([
  "lead-change", "fallen-leader", "last-man", "captain-v-captain", "new-season-leader", "season-gap-closing",
]);
// Only after the last match of the day. Before that they change all the time.
export const AFTER_THE_LAST_MATCH = new Set(["my-captain", "my-day"]);

// Only good when it is about you. About another team nobody opens it.
export const ONLY_ABOUT_ME = new Set(["my-form", "transfer-cost-place", "first-over", "hot-armband", "got-away",
  "run-ended", "passed-at-last", "big-week-over-neighbour", "last-day-hero", "club-feast"]);

// First place in the season, and the last gameweek of a month: big for everybody,
// also when their score as a story is not that high.
export const BIG_FOR_ALL = new Set(["new-season-leader", "month-last-chance"]);

// Not on the lists on purpose, because they are about a long bad time, and nobody
// wants that on a locked screen.
export const TOO_HARSH = new Set([
  // Below the average, or down the table, many gameweeks in a row.
  "below-average-run", "falling-run", "stuck",
  // How much better it was before.
  "month-ago-down", "from-the-top", "fast-start",
  // One bad captain after the other.
  "cold-armband",
  // Never won, or nearly always behind the same team.
  "still-waiting", "owns",
]);
