// The words and numbers on the flyers.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { makeWinnerFlyer, makeMonthFlyer, makeDeadlineFlyer, makeWeekFlyer, whyNoMonthFlyer } = await import("./facts.ts");
const { makeEntriesText } = await import("../entries.ts");
const { cleanNames } = await import("../names.ts");

const place = (score, scores) => 1 + scores.filter((other) => other > score).length;

// scores: one for each team. notIn: the teams that are not in, as entry IDs.
function makeBoard(scores, { notIn = [], isFinal = true, names = {} } = {}) {
  const isIn = (index) => !notIn.includes(index + 1);
  const inside = scores.filter((_, index) => isIn(index));
  const entries = scores.map((sharksPoints, index) => ({
    entryId: index + 1, teamName: names[index + 1] ?? `Team ${index + 1}`, managerName: `Person ${index + 1}`,
    isIn: isIn(index), hasLeft: false, note: null, isProvisional: !isFinal, chipUsed: null,
    sharksPoints, fplPoints: sharksPoints, transferCost: 0, tripleCaptainExtra: 0, benchBoostPoints: 0,
    rank: place(sharksPoints, scores), entrantRank: isIn(index) ? place(sharksPoints, inside) : null,
  }));

  return {
    gameweekId: 16, lastUpdated: null, isProvisional: !isFinal, isSavedCopy: false, hasEntries: inside.length > 0,
    winners: entries.filter((entry) => entry.entrantRank === 1).map((entry) => entry.entryId),
    winnerIsFinal: isFinal && inside.length > 0, entries: entries.sort((a, b) => a.rank - b.rank),
  };
}

const makeMonth = (scores, extra = {}) => ({
  title: "November", firstGameweek: 10, lastGameweek: 12, isProvisional: false, isSavedCopy: false, isMonthFinal: true, months: [],
  entries: makeBoard(scores).entries.map(({ entryId, teamName, managerName, rank, sharksPoints }) => ({ entryId, teamName, managerName, rank, sharksPoints, note: null })),
  ...extra,
});

const makeMember = (entryId, scores, extra = {}) => ({
  entryId, teamName: "", managerName: "", seasonPoints: scores.reduce((sum, score) => sum + score, 0),
  weeks: scores.map((sharksPoints, index) => ({ gameweekId: 17 - scores.length + index, sharksPoints, note: null, rankChange: 0, captainName: "Salah" })),
  ...extra,
});

const makeList = (count, deadline = "2026-12-26T11:00:00Z") => ({
  gameweekId: 17, deadline, isAfterDeadline: false,
  people: Array.from({ length: 5 }, (_, index) => ({ teamName: `Team ${index}`, isIn: index < count })),
});
const NOW = Date.parse("2026-12-24T12:00:00Z");

test("one winner, and places 2 to 5 of the teams that are in", () => {
  // Team 1 has the most points but is not in.
  const { flyer } = makeWinnerFlyer(makeBoard([99, 80, 64, 50, 40, 30, 20], { notIn: [1] }));

  assert.deepEqual(flyer.winners, [{ team: "Team 2", person: "Person 2" }]);
  assert.deepEqual([flyer.title, flyer.points, flyer.line, flyer.foot], ["Winner", "80", "Won by 16 points", "6 teams played"]);
  assert.deepEqual(flyer.rows.map((row) => `${row.place} ${row.team} ${row.points}`), ["2nd Team 3 64", "3rd Team 4 50", "4th Team 5 40", "5th Team 6 30"]);
});

test("few teams, one point, and no points", () => {
  const line = (scores) => {
    const { flyer } = makeWinnerFlyer(makeBoard(scores));
    return [flyer.line, flyer.foot, flyer.rows.length];
  };

  assert.deepEqual(line([60]), ["The only team in", "1 team played", 0]);
  assert.deepEqual(line([60, 59]), ["Won by 1 point", "2 teams played", 1]);
  assert.deepEqual(line([60, 50, 40]), ["Won by 10 points", "3 teams played", 2]);
  assert.deepEqual(line([60, 50, 40, 30]), ["Won by 10 points", "4 teams played", 3]);
  assert.equal(makeWinnerFlyer(makeBoard([1, 0])).flyer.unit, "point");
  assert.equal(makeWinnerFlyer(makeBoard([0, -4])).flyer.rows[0].points, "\u22124");
});

test("a shared win, with 2, 3, 5 and far too many teams", () => {
  for (const count of [2, 3, 5]) {
    const { flyer } = makeWinnerFlyer(makeBoard([...Array(count).fill(78), 50, 40]));
    assert.equal(flyer.title, "Joint winners");
    assert.equal(flyer.winners.length, count);
    assert.equal(flyer.line, `${count} teams level`);
    // After two winners comes 3rd place. After five there is no place up to 5.
    assert.deepEqual(flyer.rows.map((row) => row.place), { 2: ["3rd", "4th"], 3: ["4th", "5th"], 5: [] }[count]);
  }

  const { flyer } = makeWinnerFlyer(makeBoard(Array(31).fill(50)));
  assert.equal(flyer.winners.length, 7);
  assert.equal(flyer.moreWinners, "and 24 more teams");
});

test("a tie for 5th shows everybody, or says how many", () => {
  const rows = (scores) => makeWinnerFlyer(makeBoard(scores)).flyer.rows;

  assert.deepEqual(rows([90, 80, 70, 60, 55, 55, 50]).map((row) => row.place), ["2nd", "3rd", "4th", "5th", "5th"]);
  assert.deepEqual(rows([90, 80, 70, 60, 55, 55, 55, 55]).at(-1), { place: "5th", team: "4 teams", person: "All on the same points", points: "55" });
});

test("no winner flyer without entries or before the end", () => {
  assert.match(makeWinnerFlyer(makeBoard([50, 40], { notIn: [1, 2] })).why, /not saved yet/);
  assert.match(makeWinnerFlyer(makeBoard([50, 40], { isFinal: false })).why, /not final yet/);
});

test("the manager of the month", () => {
  const { flyer } = makeMonthFlyer(makeMonth([170, 168, 165, 165, 164, 10]));
  assert.deepEqual(
    [flyer.label, flyer.title, flyer.points, flyer.line, flyer.foot],
    ["November", "Manager of the month", "170", "Won by 2 points", "Gameweeks 10 to 12, 6 teams"],
  );
  assert.deepEqual(flyer.rows.map((row) => row.place), ["2nd", "3rd", "3rd", "5th"]);
  assert.equal(makeMonthFlyer(makeMonth([170, 170, 3])).flyer.title, "Managers of the month");

  assert.match(whyNoMonthFlyer(makeMonth([1], { isMonthFinal: false })), /not finished yet/);
  // The API before this version does not send isMonthFinal.
  assert.match(whyNoMonthFlyer(makeMonth([1], { isMonthFinal: undefined })), /not finished yet/);
  assert.match(whyNoMonthFlyer(makeMonth([1], { isSavedCopy: true, isMonthFinal: false })), /FPL is not answering/);
  assert.match(whyNoMonthFlyer(makeMonth([5, null])), /missing/);
});

test("the deadline: 1 team is in, 2 teams are in, and never a zero", () => {
  const count = (number) => makeDeadlineFlyer(makeList(number), NOW).flyer.count;

  assert.equal(count(0), null);
  assert.deepEqual(count(1), { figure: "1", text: "team is in so far" });
  assert.deepEqual(count(2), { figure: "2", text: "teams are in so far" });
  assert.match(makeEntriesText(makeList(1)), /\n1 team is in for this gameweek\./);
  assert.match(makeEntriesText(makeList(2)), /\n2 teams are in for this gameweek\./);

  // The page can stay open until after the deadline.
  assert.match(makeDeadlineFlyer(makeList(2), Date.parse("2026-12-26T11:00:00Z")).why, /has passed/);
});

test("my week: my place among the entries, or among everyone", () => {
  const board = makeBoard([99, 80, 64, 64, 40], { notIn: [1] });
  const card = (entryId, scores, extra) => makeWeekFlyer({ board, live: null, member: makeMember(entryId, scores, extra) }, true).flyer;

  assert.deepEqual([card(3, [64]).place, card(3, [64]).placeOf], ["Joint 2nd", "of 4 teams in"]);
  assert.deepEqual([card(1, [99]).place, card(1, [99]).placeOf], ["1st", "of all 5 teams"]);
  assert.equal(card(2, [80]).fact, "Won the gameweek by 16 points");
  assert.equal(card(1, [99]).fact, "The best score of all 5 teams");
  assert.equal(card(3, [50, 60, 70, 64]).fact, "Ahead of 1 team");
  assert.equal(card(3, [50, 60, 40, 64]).fact, "Your best score of the season");
  assert.equal(card(3, [50, 60, 70, 64]).captain.name, "Salah");
  // Without live data we do not know the points of the captain, so we say none.
  assert.equal(card(3, [64]).captain.sum, null);
  assert.equal(card(3, [64]).warning, null);
});

test("my week: the last team still gets something good and true", () => {
  const board = makeBoard([80, 64, 40]);
  const fact = (scores, extra) => makeWeekFlyer({ board, live: null, member: makeMember(3, scores, extra) }, true).flyer.fact;

  assert.equal(fact([60, 30, 60, 30, 40]), "10 points more than last week");
  assert.equal(fact([90, 90, 90, 40]), "310 points this season");
  // A flyer of an older gameweek only counts up to that gameweek.
  const later = makeMember(3, [90, 90, 90, 40, 70]);
  later.weeks.forEach((week, index) => (week.gameweekId = 13 + index));
  assert.equal(makeWeekFlyer({ board, live: null, member: later }, true).flyer.fact, "310 points after gameweek 16");
  assert.equal(fact([90, 90, 90, 40], { seasonPoints: 0 }), "Every gameweek starts from zero");
});

test("my week: not final, not started, and no score", () => {
  const card = (board, entryId = 1) => makeWeekFlyer({ board, live: null, member: makeMember(entryId, [50]) }, false);

  assert.equal(card(makeBoard([50, 40], { isFinal: false })).flyer.warning, "Not final");
  const later = { ...makeBoard([50, 40], { isFinal: false }), lastUpdated: "2026-12-20T16:30:00Z" };
  assert.match(card(later).flyer.warning, /^Not final, Sun \d\d:\d\d$/);
  assert.equal(card(makeBoard([50, 40], { isFinal: false })).flyer.fact, "In front by 10 points");
  assert.match(card(makeBoard([0, 0], { isFinal: false })).why, /Nobody has points/);
  assert.match(card(makeBoard([50, 40]), 7).why, /no score/);

  const waiting = makeBoard([50, 40]);
  waiting.entries[0].sharksPoints = null;
  assert.match(card(waiting).why, /has not sent/);
});

test("a team without a name, and two with the same name", () => {
  const raw = JSON.stringify(makeBoard([90, 80, 70], { names: { 1: "", 2: "United", 3: "United" } }));
  const { flyer } = makeWinnerFlyer(JSON.parse(raw, cleanNames));

  assert.equal(flyer.winners[0].team, "Team 1");
  // The person below the team tells them apart.
  assert.deepEqual(flyer.rows.map((row) => row.person), ["Person 2", "Person 3"]);
});
