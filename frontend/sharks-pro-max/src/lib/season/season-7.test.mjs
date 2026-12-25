// Made-up seasons, part 7 of 8. The parts run side by side. See season.check.mjs.
import test from "node:test";
import { checkPlans, checkSeason, makeSeason } from "./season.check.mjs";

const FIRST = 241;
const COUNT = 40;

test(`every story of seasons ${FIRST} to ${FIRST + COUNT - 1} is right, and reads well`, () => {
  for (let seed = FIRST; seed < FIRST + COUNT; seed++) {
    try {
      checkSeason(seed, new Set());
    } catch (problem) {
      problem.message = `Season ${seed}: ${problem.message}`;
      throw problem;
    }
  }
});

test("nobody gets a type again within three gameweeks", () => {
  const data = makeSeason(FIRST);
  checkPlans(data, data.weeks[0].entries[FIRST % 7].entryId);
  if (FIRST % 80 === 1) checkPlans(data, null);
});
