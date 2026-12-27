// Which stories may ring a phone, on made-up seasons and recorded match days.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { MONEY, SEASON_KINDS, makeDigest, makeSeason, openDigest, packDigest, readSeason } from "../season/season.check.mjs";

const { pickForPhone } = await import("./pick.ts");
const { ABOUT_ONE_WEEK, ABOUT_THE_SEASON, AFTER_THE_LAST_MATCH, BIG_FOR_ALL, LIVE, ONLY_ABOUT_ME, TOO_HARSH } = await import("./strong.ts");
const { HAS_OWN_WORDS, sayWhen, tellForPhone } = await import("./words.ts");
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
    assert.ok(title.length > 0 && title.length <= 120, `${where}: ${title}`);
    // It has to make sense three days later, on a locked phone.
    assert.doesNotMatch(`${title} ${body}`, /this week|last week/i, `${where}: ${title}`);
    assert.match(`${title} ${body}`, /\d/, `${where}: no fact in "${title}"`);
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
      assert.ok(list.every((story, index) => index === 0 || story.score <= list[index - 1].score), "not the best first");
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

  assert.match(say("i", null).title, /is injured, says FPL\.$/);
  assert.match(say("i", null).body, new RegExp(`You had him in your team in gameweek ${snapshot.gameweekId}`));
  assert.match(say("d", 50).title, /has a 50% chance to play/);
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
      assert.ok(big.every((story) => /not final|so far|still|when the gameweek is over|lead gameweek/i.test(story.body)), `${name}: sounds final`);
      if (live.phase === "after" || live.phase === "before") assert.equal(big.length + last.length, 0, name);
      assert.ok(big.every((story) => story.score >= 80 && LIVE.has(story.type) && inBox.has(story.type)), name);
      count += last.length;

      // What FPL said an hour ago is never live news.
      assert.equal(pickForPhone({ ...facts, live: { ...live, isOld: true } }, entryId, "live", now).length, 0);
    }
  }
  assert.ok(count > 0, "no story after the last match");
});
