import type { Kind } from "../kind";
import { BOLD } from "./bold";
import { CALENDAR } from "./calendar";
import { CHIPS } from "./chips";
import { CLUBS } from "./clubs";
import { ENTRIES } from "./entries";
import { LOYALTY } from "./loyalty";
import { MOOD } from "./mood";
import { NUMBERS } from "./numbers";
import { PLAYERS } from "./players";
import { REGRET } from "./regret";
import { RIVALS } from "./rivals";
import { SEASON } from "./season";
import { STREAKS } from "./streaks";
import { TRANSFERS } from "./transfers";
import { TWINS } from "./twins";
import { WHAT_IF } from "./what-if";

// Every kind of season story. A new one needs a second calculation in
// season.test.mjs, or the test fails.
export const SEASON_KINDS: Kind[] = [
  ...LOYALTY, ...TRANSFERS, ...REGRET, ...RIVALS, ...BOLD, ...TWINS, ...WHAT_IF, ...MOOD, ...CLUBS, ...PLAYERS,
  ...STREAKS, ...NUMBERS, ...CHIPS, ...SEASON, ...CALENDAR, ...ENTRIES,
];
