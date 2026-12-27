// Which stories may ring a phone, on made-up seasons and recorded match days.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { MONEY, SEASON_KINDS, makeDigest, makeSeason, openDigest, packDigest, readSeason } from "../season/season.check.mjs";

const { pickForPhone } = await import("./pick.ts");
const { ABOUT_ONE_WEEK, ABOUT_THE_LEAD, ABOUT_THE_SEASON, AFTER_THE_LAST_MATCH, BIG_FOR_ALL, LIVE, ONLY_ABOUT_ME, TOO_HARSH } = await import("./strong.ts");
const { findFirst, findRivals, findStanding } = await import("./mine.ts");
const { HAS_OWN_WORDS, HAS_TITLE, LONGEST_TITLE, sayWhen, tellForPhone } = await import("./words.ts");
const { gatherLiveFacts } = await import("../live/facts.ts");
const { KINDS } = await import("../stories/kinds.ts");
const { LIVE_KINDS } = await import("../live/kinds.ts");
const { DRAMA_KINDS } = await import("../live/drama.ts");
const { pickSeason } = await import("../season/pick.ts");

const DAY = 86_400_000;
const recorded = (name) => JSON.parse(readFileSync(new URL(`../live/recorded/${name}`, import.meta.url), "utf8"));

function checkAll(list, where) {
  for (const { type, title, body } of list) {
    assert.ok(!TOO_HARSH.has(type), `${where}: ${type} is too harsh`);
    assert.doesNotMatch(`${title} ${body}`, MONEY, `${where}: ${title}`);
    // No invisible marks, and never half a sentence.
    assert.doesNotMatch(`${title} ${body}`, /[\u0001-\u0008]|undefined|NaN|null/, `${where}: ${title}`);
    // A closed phone shows about 14 letters of the title. The first sentence of the
    // text must then say it all.
    assert.ok(title.length > 0 && title.length <= LONGEST_TITLE, `${where}: ${title}`);
    if (LIVE.has(type) || AFTER_THE_LAST_MATCH.has(type) || type.startsWith("my-") && type !== "my-doubts" && type !== "my-form" || type === "passed-me") {
      // Live news: no number of the gameweek, and the title is not said again. The API
      // writes "Not final" with the time.
      assert.doesNotMatch(body, /gameweek|not final/i, `${where}: ${body}`);
      assert.ok(!body.toLowerCase().includes(title.toLowerCase()), `${where}: ${title} | ${body}`);
      assert.match(body.slice(0, 55), /\d|did not play| against /, `${where}: no fact in 55 letters of "${body}"`);
    }
    assert.match(body.split(/(?<=[a-z\d)])\. /)[0], /\d|season|did not play|against|last|all/i, `${where}: no fact at the start of "${body}"`);
    // It has to make sense three days later, on a locked phone.
    assert.doesNotMatch(`${title} ${body}`, /this week|last week/i, `${where}: ${title}`);
    assert.match(body, /\d|did not play/, `${where}: no fact in "${body}"`);
    assert.doesNotMatch(type, /^if-|loyal/, where);
  }
}

test("a quiet day has only strong stories, best first, and a tap finds the same one on the page", () => {
  let count = 0;
  for (const seed of [3, 8, 12, 21]) {
    const data = makeSeason(seed);
    const digest = openDigest(JSON.parse(JSON.stringify(packDigest(makeDigest(readSeason(data))))));
    const last = data.weeks.at(-1);
    const board = { gameweekId: last.gameweek, isProvisional: false, isSavedCopy: false, hasEntries: last.hasEntries, winners: [], winnerIsFinal: true, lastUpdated: null, entries: last.entries };
    const history = { weeks: data.weeks, months: {}, kickOffs: {} };
    const now = ((digest.lastDay ?? 20_000) + 3) * DAY + DAY / 2;

    for (const me of [null, ...digest.teams.slice(0, 5).map((team) => team.entryId)]) {
      const list = pickForPhone({ live: null, board, history, next: null, digest }, me, "slot", now);
      checkAll(list, `season ${seed}, me ${me}`);
      // First about me, then who leads, then the rest, and in each of these the best first.
      const group = (story) => (story.mine ? 0 : ABOUT_THE_LEAD.has(story.type) ? 2 : 3);
      assert.ok(list.every((story, index) => index === 0 || group(story) > group(list[index - 1]) ||
        (group(story) === group(list[index - 1]) && story.score <= list[index - 1].score)), "wrong order");
      const onPage = new Set(pickSeason(digest, me).map((story) => story.id));
      const season = list.filter((story) => ABOUT_ONE_WEEK.has(story.type) || ABOUT_THE_SEASON.has(story.type));
      assert.ok(season.every((story) => onPage.has(story.id)), `season ${seed}, me ${me}: not on the page`);
      count += season.length;
    }
  }
  assert.ok(count > 0, "no strong story at all");
});

test("the lists only have types that exist, and nothing harsh", () => {
  const types = new Set([...SEASON_KINDS, ...KINDS, ...LIVE_KINDS, ...DRAMA_KINDS].map((kind) => kind.type));
  const strong = [...ABOUT_ONE_WEEK, ...ABOUT_THE_SEASON, ...LIVE, ...AFTER_THE_LAST_MATCH];
  assert.deepEqual([...strong, ...ONLY_ABOUT_ME, ...BIG_FOR_ALL, ...TOO_HARSH].filter((type) => !types.has(type)), []);
  assert.deepEqual(strong.filter((type) => TOO_HARSH.has(type)), []);
  assert.deepEqual([...ABOUT_ONE_WEEK, ...ABOUT_THE_SEASON].filter((type) => !HAS_TITLE.has(type)), []);
  // Everything live has words of its own.
  assert.deepEqual([...LIVE, ...AFTER_THE_LAST_MATCH].filter((type) => !HAS_OWN_WORDS.has(type)), []);
});

test("this week becomes the number of the gameweek", () => {
  assert.equal(sayWhen("This week it was 75. The most this week, after 28 last week.", 16),
    "In gameweek 16 it was 75. The most in gameweek 16, after 28 in gameweek 15.");
  assert.equal(sayWhen("56 points better than last week: Red City.", 16), "Red City were 56 points better than in gameweek 15.");
  assert.equal(sayWhen("Last week 32, this week 75: Rovers woke up.", 16), "From 32 to 75 in one week: Rovers woke up.");
});

test("injury news says what it is and why, or nothing", () => {
  const live = structuredClone(recorded(readdirSync(new URL("../live/recorded/", import.meta.url)).find((name) => {
    const file = name === "older-weeks.json" ? {} : recorded(name);
    return (file.live ?? file).teams?.length > 0;
  })));
  const snapshot = live.live ?? live;
  const facts = () => gatherLiveFacts(snapshot, [], snapshot.teams[0].entryId, Date.parse(snapshot.updatedAt));
  const me = snapshot.teams.find((team) => facts().side(team.entryId))?.entryId;
  const mine = () => gatherLiveFacts(snapshot, [], me, Date.parse(snapshot.updatedAt));
  for (const player of snapshot.players) player.status = "a";
  const story = { type: "my-doubts", id: "x", players: [], star: me };
  const player = mine().me.squad.find((item) => item.plays).player;
  const say = (status, chance) => { Object.assign(player, { status, chance }); return tellForPhone(story, mine()); };

  assert.equal(say("i", null).title, "Injury news");
  assert.match(say("i", null).body, /is injured, says FPL\./);
  assert.match(say("i", null).body, new RegExp(`You had him in your team in gameweek ${snapshot.gameweekId}`));
  assert.match(say("d", 50).body, /has a 50% chance to play/);
  // "Something is wrong with him" is not a fact.
  assert.equal(say("d", null), null);
  assert.equal(say("u", 0), null);
  assert.equal(say("a", null), null);
});

test("on a match day only big news rings, and nothing while there are no matches", () => {
  const names = readdirSync(new URL("../live/recorded/", import.meta.url)).filter((name) => name !== "older-weeks.json");
  const history = { weeks: [], months: {}, kickOffs: {} };
  const inBox = new Set([...LIVE_KINDS, ...DRAMA_KINDS].map((kind) => kind.type));
  let count = 0;

  for (const name of names) {
    const file = recorded(name);
    const live = file.live ?? file;
    const facts = { live, board: live.board, history, next: null, digest: null };
    const now = Date.parse(live.updatedAt);

    for (const { entryId } of live.board.entries.slice(0, 8)) {
      const big = pickForPhone(facts, entryId, "live", now);
      const last = pickForPhone(facts, entryId, "wrap", now);
      checkAll([...big, ...last], name);
      if (live.phase === "after" || live.phase === "before") assert.equal(big.length + last.length, 0, name);
      // First place beats all, and a quiet captain comes after my place.
      const at = (title) => last.findIndex((story) => story.title === title);
      assert.ok(at("1st today!") <= 0, `${name}: first place is not first`);
      if (at("Quiet captain") >= 0) assert.equal(last[at("Quiet captain") - 1].type, "my-place", name);
      assert.ok(big.every((story) => story.score >= 80 && (story.rival ? story.mine : LIVE.has(story.type) && inBox.has(story.type))), name);
      count += last.length;

      // What FPL said an hour ago is never live news.
      assert.equal(pickForPhone({ ...facts, live: { ...live, isOld: true } }, entryId, "live", now).length, 0);
    }
  }
  assert.ok(count > 0, "no story after the last match");
});

// Three teams that are in, and one that is not. "before" is what they had this morning.
function makeDay(rows, players = [], matches = []) {
  const now = Date.parse("2026-12-27T15:25:00Z");
  const side = ([entryId, before, points, isIn = true, squad = []]) => ({
    entry: { entryId, teamName: `Team ${entryId}`, isIn }, team: { pointsBeforeToday: before }, points, squad, left: [],
  });
  const everyone = rows.map(side).sort((a, b) => b.points - a.points);
  return {
    now, today: "2026-12-27", hasStarted: true, everyone, race: everyone.filter((item) => item.entry.isIn),
    me: everyone.find((item) => item.entry.entryId === 1),
    live: { gameweekId: 18, board: { hasEntries: true }, matches, players },
  };
}

test("one team is enough for went past, but only when both are in", () => {
  const up = findRivals(makeDay([[1, 30, 45], [2, 40, 43], [3, 41, 44, false], [4, 50, 60]]));
  assert.deepEqual(up.map(({ id, title, rival }) => [id, title, rival]), [["18:my-passed:2026-12-27-2", "You went past", "Team 2"]]);
  assert.equal(up[0].body, "Team 2, 45 to 43.");
  assert.equal(up[0].alone, "You went past Team 2, 45 to 43.");
  assert.equal(up[0].end, "You are 2nd of 3.");

  // I am not in, level is not past, and yesterday is not today.
  assert.deepEqual(findRivals(makeDay([[1, 30, 45, false], [2, 40, 43]])), []);
  assert.deepEqual(findRivals(makeDay([[1, 30, 45], [2, 40, 45]])), []);
  assert.deepEqual(findRivals({ ...makeDay([[1, 30, 45], [2, 40, 43]]), today: "2026-12-26" }), []);
});

test("went past me says why, but only when it is clear", () => {
  const player = { id: 9, name: "Haaland", club: "Man City", points: 13 };
  const matches = [{ state: "playing", home: "Man City", away: "Spurs", kickoffTime: "2026-12-27T14:00:00Z" }];
  const captain = { player, plays: true, times: 2, worth: 26 };
  const day = (mine, theirs, was = matches) => findRivals(makeDay([[1, 40, 45, true, mine], [2, 30, 50, true, theirs]], [player], was));

  assert.equal(day([], [captain])[0].body, "Team 2, 50 to 45.");
  assert.equal(day([], [captain])[0].end, "Their captain Haaland (Man City) got 26. You are 2nd of 2.");
  // I have him as captain too, so he is not the reason.
  assert.doesNotMatch(day([captain], [captain])[0].end, /Haaland/);
  // Some of his points can be from another day.
  assert.doesNotMatch(day([], [captain], [{ ...matches[0], kickoffTime: "2026-12-26T14:00:00Z" }])[0].end, /Haaland/);
});

test("my place says who is next to me, and who is left", () => {
  const facts = makeDay([[1, 40, 43], [2, 47, 47], [3, 60, 60], [4, 45, 45, false]]);
  facts.me.left = [{}, {}, {}];
  const say = (day) => { const [{ title, body }] = findStanding(day, "my-morning"); return `${title} | ${body}`; };
  assert.equal(say(facts), "You are 3rd | 43 points. Team 2 are 4 ahead, and 3 of your players are left.");
  assert.equal(say(makeDay([[1, 40, 43], [2, 30, 30]])), "You are 1st | 43 points. Team 2 are 13 behind, and none of your players are left.");
  assert.equal(say(makeDay([[1, 40, 43], [2, 30, 43]])), "You are 1st | 43 points. Team 2 are level with you, and none of your players are left.");
  assert.deepEqual(findStanding({ ...facts, hasStarted: false }, "my-morning"), []);
});

test("first at the end of the day", () => {
  assert.equal(findFirst(makeDay([[1, 40, 67], [2, 30, 62]]))[0].body, "67 points, 5 ahead of Team 2.");
  assert.equal(findFirst(makeDay([[1, 40, 67], [2, 30, 67]]))[0].body, "67 points, level with Team 2.");
  assert.deepEqual(findFirst(makeDay([[1, 40, 60], [2, 30, 67]])), []);
  // Somebody who is not in cannot be first.
  assert.deepEqual(findFirst(makeDay([[1, 40, 67, false], [2, 30, 62]])), []);
});
