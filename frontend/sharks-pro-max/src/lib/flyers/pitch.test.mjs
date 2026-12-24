// The flyers with a pitch and the Compare flyer: what is on them, and when there
// is none.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { makePitchFlyer, makeCompareFlyer, findStars } = await import("./pitch.ts");
const { findPitchChoices, findStoryChoices, makeChoice } = await import("./stories.ts");
const { makeFlyer } = await import("./choices.ts");
const { plain } = await import("../stories/you.ts");

const over = { matchId: 1, home: "A", away: "B", homeScore: 1, awayScore: 0, kickoffTime: "2026-12-20T14:00:00Z", state: "over", minutes: 90, reasons: [] };
const waiting = { ...over, state: "waiting", minutes: 0 };

// 4-4-2. Player n scores n points, player 11 is captain and 10 is vice-captain.
function makeTeam(change = {}, edit = (player) => player) {
  const role = (i) => (i === 0 || i === 11 ? 1 : i < 5 ? 2 : i < 9 ? 3 : i < 11 ? 4 : 2);
  const players = Array.from({ length: 15 }, (_, i) => edit({
    id: i + 1, name: `Player ${i + 1}`, club: "Arsenal", clubCode: "ARS", role: role(i), position: i + 1,
    isCaptain: i === 10, isViceCaptain: i === 9, times: i > 10 ? 0 : i === 10 ? 2 : 1, points: i + 1, matches: [over],
  }));
  const cost = change.transferCost ?? 0;
  const sum = players.reduce((total, player) => total + player.points * player.times, 0) - cost;
  return { entryId: 1, teamName: "Team A", managerName: "Person 1", note: null, sharksPoints: sum, transferCost: cost, chip: null, addsUp: true, players, subs: [], ...change };
}
const answerOf = (teams, isFinal = true) => ({
  gameweekId: 4, latestGameweekId: 4, isFinal, updatedAt: "2026-12-20T16:30:00Z", refreshSeconds: isFinal ? null : 60, nextGameweekId: 5, nextDeadline: null, teams,
});
const entry = (entryId, sharksPoints, extra = {}) => ({
  entryId, sharksPoints, teamName: `Team ${"ABCD"[entryId - 1]}`, managerName: `Person ${entryId}`, isIn: true, hasLeft: false, note: null, rank: 1, entrantRank: 1, fplPoints: sharksPoints, ...extra,
});
const make = (team, { isFinal = true, hasBench = null, stars = [], story = null, entries = [entry(1, team.sharksPoints), entry(2, 5, { rank: 2, entrantRank: 2 })] } = {}) =>
  makePitchFlyer({ entryId: 1, gameweek: 4, stars: () => stars }, { answer: answerOf([team], isFinal), entries, hasBench }, story);

test("my pitch: 11 players, the score as the title, and the place", () => {
  const { flyer } = make(makeTeam());
  assert.equal(plain(flyer.headline), "Team A, 77\u00a0points");
  assert.deepEqual([flyer.who, flyer.place, flyer.points, flyer.warning, flyer.bench, flyer.label], ["Person 1", "1st of 2 teams in", null, null, null, "Gameweek 4"]);
  assert.deepEqual(flyer.lines.map((line) => line.length), [1, 4, 4, 2]);
  const captain = flyer.lines[3][1];
  assert.deepEqual([captain.value, captain.badge, flyer.lines[3][0].badge], ["22", "C", "V"]);
  assert.equal(flyer.lines.flat().reduce((sum, player) => sum + Number(player.value), 0), 77);
});

test("no flyer when the players do not add up, and it says why", () => {
  const team = makeTeam();
  assert.match(make({ ...team, sharksPoints: 78 }).why, /do not match/);
  assert.match(make({ ...team, addsUp: false }).why, /do not match/);
  // The table says something else.
  assert.match(make(team, { entries: [entry(1, 80)] }).why, /do not match/);
  assert.match(make({ ...team, sharksPoints: null }, { entries: [] }).why, /not sent this score/);
  assert.match(make({ ...team, players: [], note: "No FPL team yet." }).why, /had no players in gameweek 4\. No FPL team yet\./);
  // Never another gameweek than the one we asked for.
  const other = makePitchFlyer({ entryId: 1, gameweek: 5, stars: () => [] }, { answer: answerOf([team]), entries: [], hasBench: null }, null);
  assert.match(other.why, /no team to show for gameweek 5/);
});

test("transfer costs are part of the sum and stand on the flyer", () => {
  const { flyer } = make(makeTeam({ transferCost: 8 }));
  assert.equal(plain(flyer.headline), "Team A, 69\u00a0points");
  assert.equal(flyer.cost, "8 points off for transfers");
});

test("during matches: not final with the time, and a kick-off for who still has to play", () => {
  const team = makeTeam({}, (player) => (player.id > 8 ? { ...player, points: 0, matches: [waiting] } : player));
  const { flyer } = make(team, { isFinal: false });
  assert.match(flyer.warning, /^Not final, Sun \d\d:\d\d$/);
  assert.match(flyer.lines[3][1].value, /^Sun \d\d:\d\d$/);
  assert.equal(flyer.lines[3][1].state, "waiting");
});

test("after the deadline and before the first match there is no score to show", () => {
  const { flyer } = make(makeTeam({}, (player) => ({ ...player, points: 0, matches: [waiting] })), { isFinal: false });
  assert.equal(plain(flyer.headline), "Team A, gameweek 4");
  assert.deepEqual([flyer.warning, flyer.place, flyer.points], [null, null, null]);
});

test("the bench is left out, until you want it or the story is about it", () => {
  const team = makeTeam();
  assert.equal(make(team).flyer.bench, null);
  assert.equal(make(team, { hasBench: true }).flyer.bench.length, 4);
  assert.equal(make(team, { stars: [13] }).flyer.bench.length, 4);
  // Without the bench nobody stands out, so nobody fades either.
  const off = make(team, { stars: [13], hasBench: false }).flyer;
  assert.deepEqual([off.bench, off.hasStars], [null, false]);
});

test("chips: Bench Boost points are struck, and a Triple Captain counts twice", () => {
  const boost = make(makeTeam({ chip: "bboost" }), { hasBench: true }).flyer;
  assert.ok(boost.bench.every((player) => player.isStruck) && boost.lines.flat().every((player) => !player.isStruck));
  assert.deepEqual([boost.benchNote, boost.chip], ["does not count", "Bench Boost, bench does not count"]);

  const triple = make(makeTeam({ chip: "3xc" })).flyer;
  assert.deepEqual([triple.lines[3][1].isTripled, triple.lines[3][1].value, triple.chip], [true, "22", "Triple Captain, counts twice"]);
  assert.equal(make(makeTeam({ chip: "freehit" })).flyer.chip, "Free Hit");
});

test("substitutions have an arrow, and the C moves with the armband", () => {
  const team = makeTeam({ subs: [{ inId: 5, outId: 13 }] }, (player) => ({ ...player, times: player.id === 11 ? 1 : player.id === 10 ? 2 : player.times, points: player.id === 11 ? 0 : player.points }));
  const { flyer } = make(team, { hasBench: true });
  assert.deepEqual([flyer.lines[1][3].swap, flyer.bench[1].swap], ["in", "out"]);
  assert.deepEqual(flyer.lines[3].map((player) => player.badge), ["C", null]);
});

test("a story stands above the pitch, and its player stands out", () => {
  const answer = answerOf([makeTeam()]);
  const choices = findPitchChoices(answer, null);
  const best = choices.find((choice) => choice.id.includes("pitch-best"));
  const { flyer } = makeFlyer(best, null, { answer, entries: [entry(1, 77)], hasBench: null });

  assert.equal(flyer.kind, "pitch");
  assert.equal(plain(flyer.headline), best.title);
  assert.deepEqual(flyer.lines.flat().filter((player) => player.isStar).map((player) => player.name), ["Player 11"]);
  assert.equal(flyer.points, "77\u00a0points");
  // The other designs of the same story still work, and a pitch waits for its team.
  assert.equal(makeFlyer(best, "headline").flyer.design, "headline");
  assert.equal(makeFlyer(best, "pitch"), null);
});

test("a story about one team has a pitch, and one about two or about next week has none", () => {
  const entries = [70, 69, 40, 30].map((points, index) => entry(index + 1, points, { rank: index + 1, entrantRank: index + 1, transferCost: 0, tripleCaptainExtra: 0, benchBoostPoints: 0 }));
  const week = { gameweek: 4, month: "December", kickOffs: [], isFinal: true, hasEntries: true, zeros: [], entries };
  const board = { gameweekId: 4, lastUpdated: null, isProvisional: false, isSavedCopy: false, hasEntries: true, winners: [1], winnerIsFinal: true, entries };
  const data = { board, weeks: [week], history: { weeks: [], months: {}, kickOffs: {} }, live: null, next: null, loadedAt: 0 };
  const [win] = findStoryChoices(data, null);
  assert.ok(win.designs.includes("pitch"));
  assert.equal(win.pitch.entryId, 1);

  const story = { id: "4:x:week", type: "x", headline: "", detail: "", figure: null, unit: null, duel: null, stars: [1, 2], isMine: false, isWin: false, label: null, look: null, players: [] };
  assert.equal(makeChoice(story, data, null).pitch, null);
  assert.equal(makeChoice({ ...story, id: "5:x:week", stars: [1] }, data, null).pitch, null);
});

test("chip stories point at the bench or at the captain", () => {
  const team = makeTeam();
  assert.deepEqual(findStars("bench-boost", [])(team), [12, 13, 14, 15]);
  assert.deepEqual(findStars("triple-captain", [])(team), [11]);
  assert.deepEqual(findStars("captain", [], "Player 3")(team), [3]);
  assert.deepEqual(findStars("goals", [4])(team), [4]);
});

test("compare: both scores, and the three who helped each team most", () => {
  const a = makeTeam();
  // B has two other players, and another captain.
  const b = makeTeam({ entryId: 2, teamName: "Team B" }, (player) =>
    player.id === 1 ? { ...player, id: 21, name: "Player 21", points: 9 }
      : player.id === 11 ? { ...player, isCaptain: false, times: 1 }
        : player.id === 10 ? { ...player, isCaptain: true, times: 2 } : player);
  const { flyer } = makeCompareFlyer(answerOf([a, b]));

  assert.equal(plain(flyer.headline), "Team B finished 7 points ahead.");
  assert.deepEqual(flyer.sides.map((side) => [side.points, side.isAhead]), [["77", false], ["84", true]]);
  assert.deepEqual(flyer.sides[0].players.map(({ name, value, note }) => [name, value, note]), [["Player 11", "+11", "extra as captain"], ["Player 1", "+1", null]]);
  assert.deepEqual(flyer.sides[1].players.map(({ name, value, note }) => [name, value, note]), [["Player 10", "+10", "extra as captain"], ["Player 21", "+9", null]]);
});

test("compare: level, live, and no flyer when it does not add up", () => {
  const a = makeTeam();
  const b = { ...makeTeam(), entryId: 2, teamName: "Team B" };
  assert.equal(makeCompareFlyer(answerOf([a, b])).flyer.headline, "The same score.");
  assert.match(makeCompareFlyer(answerOf([a, b], false)).flyer.warning, /^Not final/);
  assert.match(makeCompareFlyer(answerOf([a, { ...b, sharksPoints: 1 }])).why, /do not match/);
  assert.match(makeCompareFlyer(answerOf([a, { ...b, players: [], note: null }])).why, /Team B had no players/);
});
