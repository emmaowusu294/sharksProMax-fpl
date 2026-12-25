// Which stories can be a flyer, in which designs, and what is on them.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { findStoryChoices, findSeasonChoices } = await import("./stories.ts");
const { canBeFlyer } = await import("./allowed.ts");
const { pickStories } = await import("../stories/pick.ts");
const { writeMemberStory } = await import("../stories/member.ts");
const { plain } = await import("../stories/you.ts");

function makeWeek(gameweek, scores, { isFinal = true, notIn = [] } = {}) {
  const place = (list, points) => 1 + list.filter((other) => other > points).length;
  const isIn = (index) => !notIn.includes(index + 1);
  const inside = scores.filter((_, index) => isIn(index));
  return {
    gameweek, month: "December", kickOffs: [], isFinal, hasEntries: inside.length > 0, zeros: [],
    entries: scores.map((sharksPoints, index) => ({
      entryId: index + 1, teamName: `Team ${"ABCDEFGH"[index]}`, managerName: `Person ${index + 1}`, isIn: isIn(index), hasLeft: false, note: null,
      isProvisional: !isFinal, chipUsed: null, sharksPoints, fplPoints: sharksPoints, transferCost: 0, tripleCaptainExtra: 0, benchBoostPoints: 0,
      rank: place(scores, sharksPoints), entrantRank: isIn(index) ? place(inside, sharksPoints) : null,
    })),
  };
}

function makeData(weeks) {
  const week = weeks.at(-1);
  const board = {
    gameweekId: week.gameweek, lastUpdated: "2026-12-20T16:30:00Z", isProvisional: !week.isFinal, isSavedCopy: false, hasEntries: week.hasEntries,
    winners: week.entries.filter((entry) => entry.entrantRank === 1).map((entry) => entry.entryId), winnerIsFinal: week.isFinal, entries: week.entries,
  };
  return { board, weeks, history: { weeks: weeks.slice(0, -1), months: {}, kickOffs: {} }, live: null, next: null, loadedAt: 0 };
}

const OLD = [makeWeek(1, [50, 40, 45, 44]), makeWeek(2, [40, 50, 30, 20]), makeWeek(3, [45, 44, 60, 20])];

test("a flyer has the same stories as the page of that gameweek", () => {
  const data = makeData([...OLD, makeWeek(4, [70, 69, 40, 30])]);
  const { main, shorts } = pickStories(data.weeks, 4, "final");

  assert.deepEqual(
    findStoryChoices(data, null).map(({ id, title, detail }) => [id, title, detail]),
    [main, ...shorts].map((story) => [story.id, plain(story.headline), plain(story.detail)]),
  );
});

test("a close win: the two teams with their scores, or the score of the winner", () => {
  const [win] = findStoryChoices(makeData([...OLD, makeWeek(4, [70, 69, 40, 30])]), null);

  assert.deepEqual(win.designs, ["versus", "number", "headline", "pitch"]);
  assert.deepEqual(win.flyer.sides.map((side) => [side.team, side.person, side.value, side.step]), [["Team A", "Person 1", "70", 1], ["Team B", "Person 2", "69", 2]]);
  assert.deepEqual([win.flyer.figure, win.flyer.unit, win.flyer.tone, win.flyer.label, win.flyer.warning], ["70", "points", "win", "Gameweek 4", null]);
});

test("a shared win: two teams stand level, and three do not get the versus design", () => {
  const share = (scores) => findStoryChoices(makeData([...OLD, makeWeek(4, scores)]), null)[0];

  assert.deepEqual(share([70, 70, 40, 30]).flyer.sides.map((side) => side.step), [1, 1]);
  assert.equal(share([70, 70, 40, 30]).flyer.unit, "points each");
  assert.deepEqual(share([70, 70, 70, 30]).designs, ["number", "headline"]);
});

test("a story without a number and without two teams only has the headline design", () => {
  const data = makeData([makeWeek(1, [0, 0, 0], { isFinal: false })]);
  const [story] = findStoryChoices(data, null);

  assert.deepEqual(story.designs, ["headline"]);
  assert.match(story.title, /[Gg]ameweek 1/);
});

test("while scores can change, every flyer says so with the time", () => {
  const choices = findStoryChoices(makeData([...OLD, makeWeek(4, [70, 50, 40, 30], { isFinal: false })]), null);

  assert.ok(choices.length > 0);
  for (const { flyer } of choices) assert.match(flyer.warning, /^Not final, Sun \d\d:\d\d$/);
});

test("a story about my team comes under my name, and never says you", () => {
  const data = makeData([...OLD, makeWeek(4, [99, 50, 40, 30])]);
  const mine = findStoryChoices(data, 1).filter((story) => story.group === "mine");

  assert.ok(mine.length > 0);
  for (const { flyer, title, detail } of mine) {
    assert.equal(flyer.tone, "mine");
    assert.equal(flyer.tag, "Person 1");
    assert.doesNotMatch(`${title} ${detail}`, /\byou/i);
  }
  assert.ok(findStoryChoices(data, null).every((story) => story.group !== "mine"));
});

test("the hours to the deadline are not true for long, so that is no flyer", () => {
  assert.equal(canBeFlyer({ type: "deadline" }), false);
  assert.equal(canBeFlyer({ type: "goals" }), true);
});

test("the season of a team says whose season it is", () => {
  const weeks = [50, 60, 70, 40, 45, 80].map((sharksPoints, index) => ({
    gameweekId: index + 1, sharksPoints, note: null, seasonRank: 6 - index, rankChange: 1, captainName: "Haaland", tripleCaptainExtra: 0, benchBoostPoints: 0,
  }));
  const story = writeMemberStory({ entryId: 1, teamName: "Team A", managerName: "Person 1", seasonPoints: 345, seasonRank: 1, memberCount: 8, weeks }, true, []);
  const choices = findSeasonChoices(story, { entryId: 1, team: "Team A", person: "Person 1" }, 6);

  assert.equal(choices.length, story.lines.length);
  assert.equal(new Set(choices.map((choice) => choice.id)).size, choices.length);
  for (const { flyer } of choices) assert.equal(flyer.tag, "Team A, Person 1");
});
