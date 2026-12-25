// How the season stories reach the pages: which day, which tab, which flyer,
// and what stays secret.
import test from "node:test";
import assert from "node:assert/strict";
import { AGAIN, SEASON_KINDS, makeDigest, makeSeason, mixFamilies, openDigest, packDigest, pickPair, pickSeason, readSeason } from "./season.check.mjs";

const { pickAbout, pickById } = await import("./pick.ts");
const { findDay, seasonAddress, staysTrue } = await import("./answer.ts");
const { FIRST, familyOf, fillTabs, pickForToday } = await import("./tabs.ts");
const { KINDS } = await import("../stories/kinds.ts");
const { LIVE_KINDS } = await import("../live/kinds.ts");
const { DRAMA_KINDS } = await import("../live/drama.ts");
const { pickForHome } = await import("../home/stories.ts");
const { findSeasonStories } = await import("../flyers/stories.ts");
const { plain } = await import("../stories/you.ts");

const DAY = 86_400_000;
const SEEDS = [3, 8, 12, 21, 30];
const seasons = SEEDS.map((seed) => {
  const data = makeSeason(seed);
  return { data, digest: openDigest(JSON.parse(JSON.stringify(packDigest(makeDigest(readSeason(data)))))) };
});
const answerOf = (digest, me) => ({
  gameweek: digest.gameweek, lastDay: 20_000, days: digest.days.at(-1), stories: pickSeason(digest, me), about: [], pair: null, wanted: null,
});

test("every type has its own name and a second calculation, and there are enough of them", () => {
  const old = [...LIVE_KINDS, ...KINDS].map((kind) => kind.type);
  const fresh = [...SEASON_KINDS, ...DRAMA_KINDS].map((kind) => kind.type);
  const types = [...new Set([...fresh, ...old])];
  assert.equal(new Set(fresh).size, fresh.length);
  assert.deepEqual(fresh.filter((type) => old.includes(type)), []);
  assert.deepEqual(SEASON_KINDS.filter((kind) => !AGAIN[kind.type]).map((kind) => kind.type), []);
  assert.ok(types.length >= 200, `${types.length}`);

  const families = Map.groupBy(SEASON_KINDS, (kind) => kind.family);
  for (const [family, kinds] of families) assert.ok(kinds.length >= 8, `${family} has ${kinds.length}`);
  assert.ok(DRAMA_KINDS.length >= 8);
  console.log(`${types.length} types: ${[...families].map(([family, kinds]) => `${family} ${kinds.length}`).join(", ")}, live drama ${DRAMA_KINDS.length}, before ${new Set(old).size}`);
});

test("two of a family never touch, as long as there is another one", () => {
  for (const { digest } of seasons) {
    for (const { entryId } of digest.teams.slice(0, 4)) {
      const { mine, league } = fillTabs(null, answerOf(digest, entryId), "after", 20_004 * DAY);
      for (const list of [mine, league]) {
        list.slice(1, FIRST).forEach((story, index) => {
          const rest = list.slice(index + 1, FIRST).map(familyOf);
          const most = Math.max(...rest.map((family) => rest.filter((other) => other === family).length));
          if (familyOf(story) === familyOf(list[index])) assert.ok(most * 2 > rest.length, list.map(familyOf).join(" "));
        });
      }
    }
  }
  assert.deepEqual(mixFamilies(["a", "a", "b", "a", "c"], (x) => x), ["a", "b", "a", "c", "a"]);
});

test("there is something new every day, and a phone does not need a new answer for it", () => {
  for (const { digest } of seasons) {
    const answer = answerOf(digest, digest.teams[0].entryId);
    let shown = 0;
    for (let day = 1; day <= Math.min(answer.days, answer.stories.length); day++) {
      const { mine, league } = fillTabs(null, answer, "before", (20_000 + day) * DAY + 5000);
      assert.ok(mine.length + league.length > shown, `day ${day} of ${answer.days}`);
      shown = mine.length + league.length;
    }
  }
  // On the evening of the last match it is already day 1.
  assert.equal(findDay({ lastDay: 20_000 }, 20_000 * DAY + DAY - 1), 1);
  assert.equal(findDay({ lastDay: 20_000 }, 20_003 * DAY), 3);
  assert.equal(findDay({ lastDay: null }, 5), 1);
});

test("after the deadline no story calls the old gameweek this week", () => {
  for (const { digest } of seasons) {
    const { mine, league, live } = fillTabs({ mine: [], league: [] }, answerOf(digest, digest.teams[1].entryId), "live", 20_005 * DAY);
    assert.ok(live);
    for (const story of [...mine, ...league]) {
      assert.ok(staysTrue(story));
      assert.doesNotMatch(plain(`${story.headline} ${story.detail}`), /this week|next deadline|last week/i);
      assert.match(story.label, /after gameweek/);
    }
  }
});

test("Home gets one short story of today, and never on the day of the result or during matches", () => {
  const main = { id: "5:runaway:week", type: "runaway", headline: "Red won.", detail: "Yes.", figure: null, unit: null, stars: [], duel: null, score: 90, tellsMore: false, mood: "runaway", isWin: true };
  let count = 0;
  for (const { digest } of seasons) {
    const answer = answerOf(digest, digest.teams[2].entryId);
    assert.equal(pickForToday(answer, "after", 20_001 * DAY), null);
    assert.equal(pickForToday(answer, "live", 20_002 * DAY), null);
    assert.equal(pickForToday(null, "after", 20_002 * DAY), null);
    const today = pickForToday(answer, "after", 20_002 * DAY);
    const home = pickForHome({ main, shorts: [] }, null, { phase: "after", shownId: null, today });
    if (!today) continue;
    count++;
    assert.ok(today.day <= 2);
    assert.equal(home.main.headline, today.headline);
    assert.ok(plain(today.headline).length <= (today.figure ? 32 : 66) && plain(today.detail).length <= 84);
  }
  assert.ok(count > 1);

  // Every day another one.
  for (const { digest } of seasons) {
    const answer = answerOf(digest, digest.teams[2].entryId);
    const days = [2, 3, 4, 5, 6].map((day) => pickForToday(answer, "after", (20_000 + day) * DAY)?.id).filter(Boolean);
    assert.equal(new Set(days).size, days.length);
  }
});

test("Compare always has a story, and the numbers are right", () => {
  for (const { data, digest } of seasons) {
    const ids = digest.teams.map((team) => team.entryId);
    for (const a of ids.slice(0, 5)) {
      for (const b of ids) {
        const story = a === b ? null : pickPair(digest, a, b, a);
        if (!story) {
          if (a !== b) assert.ok(data.weeks.every(({ entries }) => [a, b].some((id) => (entries.find((entry) => entry.entryId === id)?.sharksPoints ?? null) === null)));
          continue;
        }
        assert.deepEqual([...story.about].sort(), [a, b].sort());
        if (story.type !== "head-to-head") continue;
        const wins = (x, y) => data.weeks.filter(({ entries }) => {
          const [p, q] = [x, y].map((id) => entries.find((entry) => entry.entryId === id));
          return p?.sharksPoints != null && q?.sharksPoints != null && !p.note && !q.note && p.sharksPoints > q.sharksPoints;
        }).length;
        assert.deepEqual(story.duel.map((side) => side.value), [wins(...story.about), wins(...[...story.about].reverse())]);
      }
    }
  }
});

test("a flyer has the story of the link, with the name of my team", () => {
  for (const { data, digest } of seasons) {
    const me = digest.teams[3].entryId;
    const other = digest.teams[4].entryId;
    const board = { gameweekId: digest.gameweek, isProvisional: false, entries: data.weeks.at(-1).entries, lastUpdated: null };

    for (const story of [...pickSeason(digest, me), ...pickAbout(digest, other, me), pickPair(digest, me, other, me)].filter(Boolean)) {
      const wanted = pickById(digest, story.id, me);
      assert.ok(wanted, story.id);
      assert.deepEqual([wanted.type, wanted.figure, wanted.about], [story.type, story.figure, story.about]);
      const season = { ...answerOf(digest, me), stories: [], wanted };
      const [choice] = findSeasonStories({ board, weeks: data.weeks, history: {}, live: null, next: null, loadedAt: 0, season }, me, 20_001 * DAY);
      assert.equal(choice.id, story.id);
      assert.ok(choice.designs.length > 0 && choice.flyer.headline === wanted.headline);
      assert.doesNotMatch(`${choice.title} ${choice.detail}`.replace(/thank[ -]you/gi, ""), /\byour?\b/i);
      // Never a pitch of a gameweek that is not finished.
      if (choice.pitch) assert.ok(choice.pitch.gameweek <= digest.gameweek && choice.designs.includes("pitch"));
    }

    // A story that only its own team may read.
    const secret = digest.found.at(-1).find(({ kind, hit }) => (kind.own || hit.own) && hit.about[0] !== me);
    if (secret) {
      const id = `${digest.gameweek}:${secret.kind.type}:${secret.hit.about.join("-")}~1`;
      assert.equal(pickById(digest, id, me), null);
      assert.ok(pickById(digest, id, secret.hit.about[0]));
    }
    for (const id of ["", "x", "1:2:3", `${digest.gameweek}:top:9~1`, "99:gap-to-top:1~1"]) assert.equal(pickById(digest, id, me), null);
  }
  assert.equal(seasonAddress({ me: 1, pair: [1, 2] }), "/season-stories?me=1&pair=1-2");
});

test("a team that is not in the answer changes nothing for a visitor", () => {
  const { digest } = seasons[0];
  assert.ok(pickSeason(digest, null).every((story) => !story.mine && !/\byou\b/i.test(plain(story.headline).replace(/thank you/gi, ""))));
});

// The API only sends finished gameweeks. If a wrong answer ever has a team of
// the next one, no story may use it before that gameweek has a result.
test("a gameweek without a result stays secret", () => {
  for (const seed of SEEDS) {
    const data = makeSeason(seed);
    const last = data.weeks.length;
    const open = { ...data, weeks: data.weeks.map((week, index) => (index === last - 1 ? { ...week, isFinal: false } : week)) };
    const before = { memory: { ...data.memory, weeks: data.memory.weeks.slice(0, -1), ignored: null }, weeks: data.weeks.slice(0, -1), extra: data.extra };
    const leaky = packDigest(makeDigest(readSeason({ ...open, memory: { ...open.memory, ignored: null } })));
    assert.deepEqual(leaky, packDigest(makeDigest(readSeason(before))));
  }
});
