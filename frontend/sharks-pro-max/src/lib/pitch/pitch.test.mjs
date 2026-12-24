// The numbers and words of the pitch and the compare page.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const T = await import("./team.ts");
const { compareTeams, findRival } = await import("./compare.ts");
const { SHIRTS, NEUTRAL, getShirt } = await import("./clubs.ts");

const over = { matchId: 1, home: "A", away: "B", homeScore: 1, awayScore: 0, kickoffTime: "2026-12-20T14:00:00Z", state: "over", minutes: 90, reasons: [] };
const waiting = { ...over, matchId: 2, kickoffTime: "2026-12-21T20:00:00Z", state: "waiting", minutes: 0, homeScore: null, awayScore: null };

// Player n scores n points. 1 keeper, 4 defenders, 4 midfielders, 2 forwards, and the captain is player 11.
function makeTeam({ ids = Array.from({ length: 15 }, (_, i) => i + 1), captain = 11, vice = 10, cost = 0, chip = null, subs = [] } = {}) {
  const role = (i) => (i === 0 || i === 11 ? 1 : i < 5 ? 2 : i < 9 ? 3 : i < 11 ? 4 : 2);
  const players = ids.map((id, i) => ({
    id, name: `Player ${id}`, club: "Arsenal", clubCode: "ARS", role: role(i), position: i + 1,
    isCaptain: id === captain, isViceCaptain: id === vice, times: i > 10 ? 0 : id === captain ? 2 : 1, points: id, matches: [over],
  }));
  const team = { entryId: 1, teamName: "T", managerName: "P", note: null, transferCost: cost, chip, addsUp: true, players, subs };
  return { ...team, sharksPoints: T.sumPitch(team) - cost };
}

test("the formation has the goalkeeper first and leaves out the bench", () => {
  const team = makeTeam();
  assert.equal(T.getFormation(team), "4-4-2");
  assert.deepEqual(T.getLines(team).map((line) => line.length), [1, 4, 4, 2]);
  assert.equal(T.sumPitch(team), 66 + 11);
  assert.equal(T.sumBench(team), 12 + 13 + 14 + 15);
});

test("the C is on the player who really counts twice", () => {
  const team = makeTeam();
  const badge = (t, id) => T.getBadge(t.players.find((p) => p.id === id), t);
  assert.deepEqual([badge(team, 11), badge(team, 10), badge(team, 3)], ["C", "V", null]);

  const moved = { ...team, players: team.players.map((p) => ({ ...p, times: p.id === 11 ? 0 : p.id === 10 ? 2 : p.times })) };
  assert.deepEqual([badge(moved, 11), badge(moved, 10)], [null, "C"]);
  assert.match(T.explainTeam(moved, true)[0], /Player 11 did not play, so Player 10 was captain/);

  const nobody = { ...team, players: team.players.map((p) => ({ ...p, times: Math.min(p.times, 1) })) };
  assert.equal(badge(nobody, 11), "C");
  assert.match(T.explainTeam(nobody, true)[0], /nobody counts twice/);
  assert.deepEqual(T.explainTeam(nobody, false), []);
});

test("chips and substitutions are explained", () => {
  assert.match(T.explainTeam(makeTeam({ chip: "3xc" }), true)[0], /captain counts twice/);
  assert.match(T.explainTeam(makeTeam({ chip: "bboost" }), true)[0], /does not count \(54 points\)/);
  assert.deepEqual(T.explainTeam(makeTeam({ chip: "wildcard" }), true), []);
  assert.deepEqual(T.explainTeam(makeTeam({ subs: [{ inId: 5, outId: 13 }] }), true), ["Player 5 came in for Player 13, who did not play."]);
});

test("a player is waiting, playing or done, also with two matches", () => {
  const state = (...matches) => T.getState({ matches });
  assert.equal(state(waiting), "waiting");
  assert.equal(state({ ...over, state: "playing" }), "playing");
  assert.equal(state({ ...over, state: "playing", minutes: 0 }), "over");
  assert.equal(state(over, waiting), "over");
  assert.equal(state(waiting, waiting), "waiting");
  assert.equal(state(), "none");
  assert.equal(T.getNextMatch({ matches: [over, waiting] }).matchId, 2);
});

test("reasons read well for one and for more", () => {
  const say = (name, count) => T.nameReason({ name, count });
  assert.deepEqual(
    [say("goals_scored", 1), say("goals_scored", 2), say("minutes", 90), say("clean_sheets", 1), say("bonus", 3), say("big_chances", 2)],
    ["1 goal", "2 goals", "90 minutes", "Clean sheet", "Bonus", "2 big chances"],
  );
  assert.deepEqual([T.points(1), T.points(0), T.points(-1), T.points(5)], ["1 point", "0 points", "-1 point", "5 points"]);
});

test("the differences add up to the gap", () => {
  // The same first ten players. Another forward, another captain, a transfer.
  const a = makeTeam({ cost: 4 });
  const b = makeTeam({ ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 12, 13, 14, 11], captain: 10, vice: 9 });
  const result = compareTeams(a, b);

  assert.equal(result.gap, a.sharksPoints - b.sharksPoints);
  assert.equal(result.sum, result.gap);
  assert.ok(result.addsUp);
  // 11 is on one pitch and on the other bench. 10 is only captain once.
  assert.deepEqual(result.different.map((row) => row.player.id), [11, 20, 10]);
  assert.deepEqual(result.same.map((row) => row.player.id), [9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.deepEqual(result.bench.map((row) => row.player.id), [15, 14, 13, 12]);
});

test("two equal teams have no difference", () => {
  const result = compareTeams(makeTeam(), makeTeam());
  assert.deepEqual([result.different.length, result.gap, result.addsUp], [0, 0, true]);
});

test("a team that did not exist yet counts as 0", () => {
  const none = { ...makeTeam(), players: [], sharksPoints: 0, addsUp: false, note: "No FPL team yet." };
  const result = compareTeams(makeTeam(), none);
  assert.equal(result.gap, 77);
  assert.ok(result.addsUp);
});

test("when a pitch does not match the table, the sum is hidden and the scores stay", () => {
  const wrong = { ...makeTeam(), sharksPoints: 90, addsUp: false };
  const result = compareTeams(wrong, makeTeam());
  assert.equal(result.gap, 13);
  assert.equal(result.addsUp, false);
  assert.equal(compareTeams({ ...wrong, sharksPoints: null }, makeTeam()).gap, null);
});

test("the closest rival is the nearest in the season, and the one above when equal", () => {
  const season = (scores) => ({ entries: scores.map((sharksPoints, i) => ({ entryId: i + 1, sharksPoints })) });
  assert.equal(findRival(season([900, 880, 875, 800]), 2), 3);
  assert.equal(findRival(season([890, 880, 870]), 2), 1);
  assert.equal(findRival(season([900, null]), 1), null);
  assert.equal(findRival(season([900, 880]), 7), null);
});

test("every shirt colour is a real colour, and an unknown club gets the neutral shirt", () => {
  assert.equal(Object.keys(SHIRTS).length, 20);
  for (const shirt of [...Object.values(SHIRTS), NEUTRAL])
    for (const colour of Object.values(shirt)) assert.match(colour, /^#[0-9a-f]{6}$/);
  assert.equal(getShirt("XYZ"), NEUTRAL);
  assert.equal(getShirt(""), NEUTRAL);
});
