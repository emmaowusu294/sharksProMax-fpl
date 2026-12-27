// The checks for the season stories. The season-*.test.mjs files run them
// side by side, each on its own made-up seasons.
import { registerHooks } from "node:module";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { Season } = await import("./facts.ts");
const { findFacts, makeDigest, openDigest, packDigest } = await import("./digest.ts");
const { pickAbout, pickPair, pickSeason, TRULY_BIG, REST } = await import("./pick.ts");
const { mixFamilies } = await import("./mix.ts");
const { SEASON_KINDS } = await import("./kinds/index.ts");
const { speak, plain, wordsFor } = await import("../stories/you.ts");
const { makeNames } = await import("../stories/week.ts");
const { checkTeams, checkRepeat, checkYou, checkPlain, withoutTeams } = await import("../stories/you.check.mjs");
const { makeSeason } = await import("./season.made.mjs");
const { Raw, AGAIN } = await import("./season.raw.mjs");

export { SEASON_KINDS, AGAIN, Season, makeDigest, makeSeason, mixFamilies, openDigest, packDigest, pickAbout, pickPair, pickSeason };
export const readSeason = (data) => new Season(data.memory, data.weeks, data.extra);

// Every number and name of a story, worked out again in another way.
export function checkFacts(raw, gameweek, { kind, hit }) {
  const where = `${kind.type}, gameweek ${gameweek}, teams ${hit.about}`;
  let again;
  try {
    again = AGAIN[kind.type](raw, gameweek, hit.about, hit.d);
  } catch (problem) {
    throw new Error(`${where}: ${problem.message}`);
  }
  assert.deepEqual({ ...hit.d }, again, where);
  assert.ok(hit.score > 0 && hit.score <= 100, `${where}: score ${hit.score}`);
  if (hit.duel) {
    assert.equal(hit.duel.length, 2, where);
    for (const side of hit.duel) {
      assert.ok(hit.about.includes(side.entryId) || raw.rank(side.entryId, gameweek) === 1, where);
      const allowed = [raw.team(side.entryId, gameweek)?.score, raw.total(side.entryId, gameweek), ...Object.values(hit.d)];
      if (!side.unit.includes("month")) assert.ok(allowed.includes(side.value), `${where}: ${side.value} ${side.unit}`);
    }
  }
}

// Lower case, because Cash plays for Aston Villa.
export const MONEY = /\b(money|cash|cedis?|price|pesewas?|salary|refunds?|fee|fees|bet|stake|pot money|rent)\b|\$|\u00a3|\u20b5/;

// All the wordings of one story, for the others and for each of its teams.
export function checkWords({ kind, hit }, entries, gameweek) {
  for (const meId of [null, ...hit.about]) {
    const name = makeNames(entries, meId);
    const [a, b] = hit.about.map(name);
    const ways = kind.say({ ...wordsFor(a ?? ""), a: a ?? "", b: b ?? "", name }, hit.d);
    const where = `${kind.type}, gameweek ${gameweek}, me ${meId}`;
    assert.ok(ways.length >= 5, where);
    assert.equal(new Set(ways.map(([headline]) => headline)).size, ways.length, `${where}: the same headline twice`);

    for (const way of ways) {
      const texts = speak(...way);
      const [headline, detail] = texts;
      assert.doesNotMatch(texts.join(" "), /undefined|NaN|null|\[object|\d\.\d{3}/, where);
      assert.match(headline, /[.!?]\u0003?$/, `${where}: "${headline}"`);
      assert.match(detail, /[.!?]\u0003?$/, `${where}: "${detail}"`);
      assert.doesNotMatch(withoutTeams(texts.join(" ")), MONEY, `${where}: "${texts.join(" ")}"`);
      if (kind.family === "what-if") assert.match(headline, /^What if /, where);
      texts.forEach((text) => checkTeams(text, entries, where));
      // "United" and "the other United" are two teams.
      if (!/he other \u0002/.test(texts.join(" "))) checkRepeat(texts, where);
      // A player with the club is a clear subject too, and so is a "What if".
      checkPlain(plain(headline), [...entries.map((entry) => entry.teamName), ...Object.values(hit.d).filter((value) => /\(.+\)/.test(value)), "What if "], where);
      const mine = entries.find((entry) => entry.entryId === meId);
      if (mine && entries.filter((entry) => entry.teamName === mine.teamName).length === 1) texts.forEach((text) => checkYou(text, `\u0002${mine.teamName}\u0003`, where));
    }
  }
}

// What one person gets through a whole season.
export function checkPlans(data, meId) {
  const seen = [];
  for (let gw = 1; gw <= data.weeks.length; gw++) {
    const then = { ...data, memory: { ...data.memory, weeks: data.memory.weeks.slice(0, gw), ignored: gw === data.weeks.length ? data.memory.ignored : null }, weeks: data.weeks.slice(0, gw) };
    const digest = openDigest(JSON.parse(JSON.stringify(packDigest(makeDigest(readSeason(then))))));
    const stories = pickSeason(digest, meId);
    const where = `gameweek ${gw}, me ${meId}`;

    // Never the same type twice, and not again within three gameweeks.
    assert.equal(new Set(stories.map((story) => story.type)).size, stories.length, where);
    for (const { type, score } of stories) {
      if (score < TRULY_BIG) assert.ok(!seen.slice(-REST).some((types) => types.has(type)), `${where}: ${type} is back too soon`);
    }
    seen.push(new Set(stories.map((story) => story.type)));

    // A story that only its own team may read.
    const own = new Set(SEASON_KINDS.filter((kind) => kind.own).map((kind) => kind.type));
    assert.ok(stories.every((story) => !own.has(story.type) || story.about[0] === meId), where);
    assert.ok(stories.every((story) => story.day >= 1 && story.day <= Math.max(1, digest.days[gw - 1])), where);
    // The same again gives the same stories, so a refresh changes nothing.
    assert.deepEqual(pickSeason(digest, meId), stories, where);

    // For a flyer: the same stories, with the name of my team.
    const named = pickSeason(digest, meId, false);
    assert.deepEqual(named.map((story) => story.id), stories.map((story) => story.id), where);
    assert.ok(named.every((story) => !/(?<!thank[ -])\byour?\b/i.test(`${story.headline} ${story.detail}`)), where);
  }
}

export function checkSeason(seed, types) {
  const data = makeSeason(seed);
  const season = readSeason(data);
  assert.equal(season.last, data.weeks.length);
  const raw = new Raw(data);
  const worded = new Set();

  for (let gw = 1; gw <= season.last; gw++) {
    for (const item of findFacts(season, gw)) {
      types.add(item.kind.type);
      checkFacts(raw, gw, item);
      // The words do not change with the numbers, so a few of each are enough.
      const key = `${item.kind.type}-${gw % 4}`;
      if (!worded.has(key)) checkWords(item, data.weeks[gw - 1].entries, gw);
      worded.add(key);
    }
  }
}
