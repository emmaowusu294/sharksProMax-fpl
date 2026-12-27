// What you can choose on the page "Create a flyer", and what a link opens.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { listChoices, findChoice, makeFlyer, nameFile } = await import("./choices.ts");
const { flyerAddress, readAddress } = await import("./address.ts");

const entries = (scores) =>
  scores.map((sharksPoints, index) => ({
    entryId: index + 1, teamName: `Team ${"ABCD"[index]}`, managerName: `Person ${index + 1}`, isIn: true, hasLeft: false, note: null, isProvisional: false,
    chipUsed: null, sharksPoints, fplPoints: sharksPoints, transferCost: 0, tripleCaptainExtra: 0, benchBoostPoints: 0,
    rank: 1 + scores.filter((other) => other > sharksPoints).length, entrantRank: 1 + scores.filter((other) => other > sharksPoints).length,
  }));
const week = (gameweek, scores, isFinal = true) => ({ gameweek, month: "December", kickOffs: [], isFinal, hasEntries: true, zeros: [], entries: entries(scores) });

function makeData({ isFinal = true, hasTeam = true, newest = 4, ...extra } = {}) {
  const weeks = [week(1, [50, 40, 45, 44]), week(2, [40, 50, 30, 20]), week(3, [45, 44, 60, 20]), week(4, [70, 69, 40, 30], isFinal)];
  const board = {
    gameweekId: 4, lastUpdated: "2026-12-20T16:30:00Z", isProvisional: !isFinal, isSavedCopy: false, hasEntries: true, winners: [1], winnerIsFinal: isFinal, entries: weeks[3].entries,
  };
  const member = {
    entryId: 1, teamName: "Team A", managerName: "Person 1", seasonPoints: 205, seasonRank: 1, memberCount: 4,
    weeks: weeks.map((item) => ({ gameweekId: item.gameweek, sharksPoints: item.entries[0].sharksPoints, note: null, seasonRank: 1, rankChange: 0, captainName: "Haaland", tripleCaptainExtra: 0, benchBoostPoints: 0 })),
  };
  return {
    board, weeks, history: { weeks: weeks.slice(0, 3), months: {}, kickOffs: {} }, live: null, next: null, loadedAt: 0, newest,
    member: hasTeam ? member : null, months: ["December"], month: null, isAdmin: false, entries: null, team: null, owners: null, compared: null, ...extra,
  };
}
const ids = (choices) => choices.map((choice) => choice.id);

test("about me comes first, then this week, then the league", () => {
  const groups = listChoices(makeData(), true, null).map((choice) => choice.group);
  assert.deepEqual(groups, [...groups].sort((a, b) => ["mine", "week", "league"].indexOf(a) - ["mine", "week", "league"].indexOf(b)));
  assert.equal(listChoices(makeData(), true, null)[0].id, "my-week");
  assert.ok(listChoices(makeData({ hasTeam: false }), true, null).every((choice) => choice.group !== "mine"));
});

test("no winner flyer before the scores are final, and a link to it says why", () => {
  assert.ok(ids(listChoices(makeData(), true, null)).includes("winner"));
  assert.ok(!ids(listChoices(makeData({ isFinal: false }), true, null)).includes("winner"));

  const { choice } = findChoice(listChoices(makeData({ isFinal: false }), true, "winner"), "winner");
  assert.match(makeFlyer(choice, null).why, /not final yet/);
});

test("the deadline is only there with the list of an admin", () => {
  const list = { gameweekId: 5, deadline: "2026-12-26T11:00:00Z", isAfterDeadline: false, people: [{ isIn: true }] };
  const now = Date.parse("2026-12-24T12:00:00Z");
  assert.ok(!ids(listChoices(makeData(), true, "deadline", now)).includes("deadline"));
  assert.ok(ids(listChoices(makeData({ entries: list }), true, null, now)).includes("deadline"));
});

test("the season of a team is not on a flyer of an old gameweek", () => {
  const season = (data) => ids(listChoices(data, true, null)).filter((id) => id.includes(":season-"));
  assert.ok(season(makeData()).length > 0);
  assert.deepEqual(season(makeData({ newest: 9 })), []);
});

test("a link opens its own story, the same kind in another week, or the first one", () => {
  const choices = listChoices(makeData({ hasTeam: false }), true, null);
  const story = choices.find((choice) => choice.group === "week" && choice.id !== "winner");
  const type = story.id.split(":")[1];

  assert.deepEqual(findChoice(choices, story.id), { choice: story, isOther: false });
  assert.deepEqual(findChoice(choices, `12:${type}:week`), { choice: story, isOther: false });
  assert.deepEqual(findChoice(choices, "4:nothing:week"), { choice: choices[0], isOther: true });
  assert.deepEqual(findChoice(choices, null), { choice: choices[0], isOther: false });
  assert.deepEqual(findChoice([], null), { choice: null, isOther: false });
});

test("a design that does not fit becomes the best one", () => {
  const story = listChoices(makeData(), true, null).find((choice) => choice.designs.length > 1);
  const last = story.designs.filter((design) => design !== "pitch").at(-1);
  assert.equal(makeFlyer(story, last).flyer.design, last);
  assert.equal(makeFlyer(story, null).flyer.design, story.designs[0]);
  assert.equal(makeFlyer({ ...story, designs: ["headline"] }, "versus").flyer.design, "headline");
  assert.match(nameFile(story, makeFlyer(story, last).flyer), /^gameweek-4-[a-z-]+$/);
});

test("the address and back", () => {
  const wish = { gameweek: 4, story: "4:goals:124-1-0", team: 99000002, other: 99000001, month: null, deadline: null };
  assert.deepEqual(readAddress(new URLSearchParams(flyerAddress(wish).split("?")[1])), wish);
  assert.equal(flyerAddress({}), "/flyer");
  assert.equal(readAddress(new URLSearchParams("gw=99&for=-1&team=x")).gameweek, null);
  assert.equal(readAddress(new URLSearchParams("gw=99&for=-1&team=x")).team, null);
});
