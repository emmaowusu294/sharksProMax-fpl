// Run with: npm test
// Node can read .ts files, but it wants the ending in every import. This small
// hook adds it, so the app code can stay as it is.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { KINDS } = await import("./kinds.ts");
const { pickStories, pickAll, tellFor } = await import("./pick.ts");
const { writeOpening } = await import("./opening.ts");
const { makeNames, gatherFacts } = await import("./week.ts");

// ---- Made-up weeks -------------------------------------------------------

const PEOPLE = ["Ama Serwaa", "Kwesi Boateng", "Yaw Darko", "Nii Armah", "Esi Lamptey", "Kofi Badu",
  "Efua Quaye", "Kojo Addo", "Adwoa Sarpong", "Fiifi Quansah", "P Acheampong", "You go cry Best"];

const person = (index, fpl, extra = {}) => {
  const score = { fplPoints: fpl, transferCost: 0, tripleCaptainExtra: 0, benchBoostPoints: 0, isIn: true, note: null, hasLeft: false, chipUsed: null, ...extra };
  return {
    entryId: index + 1, managerName: PEOPLE[index] ?? `Person${index} Test`, teamName: `Team ${index}`,
    rank: null, entrantRank: null, isProvisional: false,
    sharksPoints: fpl === null ? null : fpl - score.transferCost - score.tripleCaptainExtra - score.benchBoostPoints,
    ...score,
  };
};

const week = (gameweek, entries, extra = {}) => ({
  gameweek, month: `Month ${Math.ceil(gameweek / 4)}`, kickOffs: [], isFinal: true, hasEntries: true, entries, zeros: [], ...extra,
});

const scores = (...list) => list.map((points, index) => person(index, points));
const typesOf = ({ main, shorts }) => [main, ...shorts].filter(Boolean).map((story) => story.type);
const kindOf = (type) => KINDS.find((kind) => kind.type === type);

// ---- The rules of the picker ---------------------------------------------

test("there are at least 25 story types with at least 4 different wordings each", () => {
  assert.ok(KINDS.length >= 25);
  assert.equal(new Set(KINDS.map((kind) => kind.type)).size, KINDS.length);

  for (const kind of KINDS) {
    const said = kind.say.map((words) => words({ a: "Ama", b: "Nii", n: 5, m: 7, gw: 9 })[0]);
    assert.ok(said.length >= 4, `${kind.type} has ${said.length}`);
    assert.equal(new Set(said).size, said.length, `${kind.type} says the same thing twice`);
  }
});

test("no wording mentions money or paying", () => {
  const text = KINDS.flatMap((kind) => kind.say.map((words) => words({ a: "A", b: "B", n: 2, m: 3, gw: 9 }).join(" "))).join("\n");
  assert.doesNotMatch(text, /unpaid|\bpaid\b|\bpay\b|money|cash|prize|\bpot\b|gambl|\bbet\b|price|cedi/i);
});

test("300 random seasons keep every rule", () => {
  let seed = 7;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const seen = new Set();

  for (let season = 0; season < 300; season++) {
    const size = 12 + Math.floor(random() * 19);
    const weeks = [];

    for (let gameweek = 1; gameweek <= 38; gameweek++) {
      const base = 25 + random() * 50;
      const isIn = Array.from({ length: size }, () => random() < 0.6);
      weeks.push(week(gameweek, Array.from({ length: size }, (_, index) => {
        const chip = random();
        return person(index, Math.round(base + random() * 45 - 10), {
          transferCost: random() < 0.15 ? 4 : 0,
          tripleCaptainExtra: chip < 0.03 ? Math.round(random() * 15) : 0,
          benchBoostPoints: chip > 0.97 ? Math.round(random() * 20) : 0,
          isIn: isIn[index],
        });
      }), { kickOffs: gameweek === 18 ? ["2026-12-26T12:30:00Z"] : gameweek === 20 ? ["2027-01-01T17:30:00Z"] : [] }));
    }

    // Three gameweeks from each season, so the test stays quick.
    const at = 2 + Math.floor(random() * 34);
    const three = [at, at + 1, at + 2].map((gameweek) => [gameweek, pickStories(weeks, gameweek, "final")]);

    three.forEach(([gameweek, stories], index) => {
      const all = [stories.main, ...stories.shorts].filter(Boolean);
      const text = all.map((story) => `${story.headline} ${story.detail} ${story.figure ?? ""}`).join(" ");
      typesOf(stories).forEach((type) => seen.add(type));

      assert.doesNotMatch(text, /undefined|NaN|Infinity|null|Someone|\bby 0\b/);
      assert.ok(stories.shorts.length <= 5);

      const themes = all.map((story) => kindOf(story.type).theme);
      assert.equal(new Set(themes).size, themes.length, "two similar stories");

      const stars = all.flatMap((story) => story.stars);
      assert.equal(new Set(stars).size, stars.length, "one person starred twice");

      // The winner is always in the main story.
      const people = weeks[gameweek - 1].entries.filter((entry) => entry.isIn);
      const best = Math.max(...people.map((entry) => entry.sharksPoints));
      const winner = people.find((entry) => entry.sharksPoints === best);
      assert.ok(stories.main.stars.includes(winner.entryId));

      if (index > 0) {
        const before = three[index - 1][1];
        assert.notEqual(stories.main.headline, before.main.headline);
        for (const story of stories.shorts) {
          assert.ok(!typesOf(before).includes(story.type) || story.score >= 95, `${story.type} twice in a row`);
        }
      }
    });

    assert.deepEqual(pickStories(weeks, at, "final"), three[0][1], "a refresh changed the words");
  }

  console.log(`story types seen in random seasons: ${seen.size}`);
});

test("a later gameweek never changes the story of an old one", () => {
  const weeks = [week(1, scores(50, 40, 30)), week(2, scores(20, 60, 30)), week(3, scores(90, 10, 20))];
  assert.deepEqual(pickStories(weeks, 2, "final"), pickStories(weeks.slice(0, 2), 2, "final"));
});

// ---- Single stories ------------------------------------------------------

const mainOf = (weeks, moment = "final") => pickStories(weeks, weeks.at(-1).gameweek, moment).main;

test("the main story suits the week", () => {
  assert.equal(mainOf([week(1, scores(100, 80, 70))]).mood, "runaway");
  assert.equal(mainOf([week(1, scores(81, 80, 70))]).type, "one-point");
  assert.equal(mainOf([week(1, scores(80, 80, 70))]).type, "shared-win");
  assert.equal(mainOf([week(1, scores(80, 72, 70))]).type, "win");

  // Ama is last in the season after 3 gameweeks, then wins.
  const quiet = [1, 2, 3].map((n) => week(n, scores(10, 60, 50, 40)));
  assert.equal(mainOf([...quiet, week(4, scores(70, 62, 50, 40))]).mood, "shock");

  const high = [1, 2, 3, 4].map((n) => week(n, scores(80, 70 + n, 60)));
  assert.equal(mainOf([...high, week(5, scores(30, 25, 22))]).type, "back-to-back");
  assert.equal(mainOf([week(1, scores(80, 60, 50)), ...[2, 3, 4].map((n) => week(n, scores(40, 80 + n, 50))), week(5, scores(45, 30, 38))]).mood, "low");
});

test("during matches nobody is called a winner", () => {
  for (const list of [scores(90, 60), scores(62, 60), scores(60, 60), scores(70, 60)]) {
    for (let gameweek = 1; gameweek <= 5; gameweek++) {
      const { main } = pickStories([week(gameweek, list, { isFinal: false })], gameweek, "live");
      assert.match(main.type, /^live-/);
      assert.doesNotMatch(main.headline, /\bwins?\b|winner/);
    }
  }
});

test("without confirmed entries nobody is called the winner", () => {
  const open = week(1, scores(90, 60, 50).map((entry) => ({ ...entry, isIn: false })), { hasEntries: false });
  const { main } = pickStories([open], 1, "final");
  assert.equal(main.isWin, false);
  assert.equal(main.type, "top-score");
});

test("ticking entries later gives an old gameweek its winner", () => {
  const open = week(1, scores(90, 60, 50).map((entry) => ({ ...entry, isIn: false })), { hasEntries: false });
  assert.equal(pickAll([open]).get(1).main.isWin, false);

  // Now the admin ticks the second and third person.
  const ticked = { ...open, hasEntries: true, entries: open.entries.map((entry) => ({ ...entry, isIn: entry.entryId > 1 })) };
  const { main } = pickAll([ticked]).get(1);
  assert.equal(main.isWin, true);
  assert.deepEqual(main.stars, [2]);
});

test("the winner does not read the same fact twice", () => {
  const weeks = [week(1, [...scores(100, 80, 70), person(3, 90, { benchBoostPoints: 14 })])];
  const stories = pickStories(weeks, 1, "final");
  assert.equal(tellFor(stories, 2).main.type, "runaway");

  const mine = tellFor(stories, 1);
  assert.ok(!mine.main?.isWin);
  assert.ok(!mine.main?.stars.includes(1));
});

test("someone who started fresh has 0 in the season, but keeps the old win", () => {
  const weeks = [week(1, scores(90, 60), { zeros: [1] }), week(2, scores(10, 20))];
  const facts = gatherFacts(weeks, 2);
  assert.deepEqual(facts.seasonNow.map((row) => [row.entryId, row.points]), [[2, 80], [1, 10]]);
  assert.deepEqual(facts.books[0].winners, [1]);
});

test("a record needs enough gameweeks where we know who was in", () => {
  const unknown = [1, 2, 3, 4].map((n) => week(n, scores(40, 30, 20).map((e) => ({ ...e, isIn: false })), { hasEntries: false }));
  const types = typesOf(pickStories([...unknown, week(5, scores(70, 60, 50))], 5, "final"));
  assert.ok(!types.some((type) => ["first-win", "record-score", "record-gap", "most-in"].includes(type)));
});

test("someone who had not joined yet is never in a story", () => {
  const late = { note: "Joined in gameweek 2. This week counts as 0.", isIn: false };
  const weeks = [week(1, [person(0, 50), person(1, 45), person(2, 0, late)]), week(2, scores(48, 45, 60))];
  assert.ok(!typesOf(pickStories(weeks, 2, "final")).includes("comeback"));
});

test("removed chip points can change the order, and the story says so", () => {
  const list = [person(0, 70), person(1, 82, { benchBoostPoints: 14, chipUsed: "bboost" }), person(2, 60)];
  const story = pickStories([week(1, list)], 1, "final").shorts.find((item) => item.type === "order-changed");
  assert.deepEqual(story.stars, [2]);
  assert.equal(story.figure, "\u221214");
});

// ---- Names and the opening -----------------------------------------------

test("names are shortened only when the first word is a clear first name", () => {
  const names = ["Nii Armah", "P Acheampong", "FPL ETHAN", "You go cry Best", "Emmanuel Kwao", "Emmanuel Asare", "IG - -lichmondo", "Gabriel Kofi Okyere"];
  const name = makeNames(names.map((managerName, index) => ({ entryId: index, managerName })));
  assert.deepEqual(names.map((_, index) => name(index)),
    ["Nii", "P Acheampong", "FPL ETHAN", "You go cry Best", "Emmanuel Kwao", "Emmanuel Asare", "IG - -lichmondo", "Gabriel"]);
});

test("the opening is right in every situation", () => {
  const read = (list, me, moment, extra = {}) => {
    const { start, score, note } = writeOpening(week(9, list, extra), list[me], moment, 3);
    return `${[start, score].filter(Boolean).join(" ")} ${note ?? ""}`.trim();
  };

  assert.equal(read(scores(88, 76, 76), 1, "live"), "Kwesi, you are joint 2nd of 3 with 76 points");
  assert.equal(read(scores(88, 76, 70), 2, "final"), "Yaw, you finished 3rd of 3 with 70 points Next week starts from zero.");
  assert.equal(read(scores(88, 76), 0, "live"), "Ama, you are in front by 12, with 88 points");
  assert.equal(read(scores(88, 76), 0, "final"), "Ama, you won gameweek 9 by 12, with 88 points");
  assert.equal(read(scores(88, 88, 70), 0, "live"), "Ama, you share the lead with Kwesi, on 88 points");
  assert.equal(read(scores(88, 88, 70), 1, "final"), "Kwesi, you share the win with Ama, on 88 points");
  assert.equal(read([person(0, 60), person(1, 1, { isIn: false })], 1, "final"), "Kwesi, you scored 1 point You are not in this week. Among everyone, that is 2nd of 2.");
  assert.equal(read(scores(60, 50).map((e) => ({ ...e, isIn: false })), 0, "final", { hasEntries: false }), "Ama, you scored 60 points That is 1st of 2 among everyone. This week's entries are not confirmed yet.");
  assert.equal(read(scores(null, null), 0, "before"), "Ama, your gameweek 9 team is set. You are 3rd in the season.");
  assert.equal(read([person(0, null), person(1, 40)], 0, "live"), "Ama, FPL has not sent your score yet.");
});

test("a season-high score beats a climb by the same person", () => {
  // Eleven people hardly move, and Badu goes from the bottom to 122 points.
  const low = scores(60, 58, 56, 54, 52, 50, 48, 46, 44, 42, 40, 38).map((entry) => ({ ...entry, isIn: false }));
  const weeks = [1, 2, 3, 4].map((gameweek) => week(gameweek, low, { hasEntries: false }));
  const big = low.map((entry, index) => (index === 9 ? { ...entry, fplPoints: 122, sharksPoints: 122 } : entry));
  const { main } = pickStories([...weeks, week(5, big, { hasEntries: false })], 5, "final");

  assert.equal(main.type, "season-high");
  assert.match(`${main.headline} ${main.detail}`, /122/);
});

test("a winner from the lower half reads clearly, with the real place", () => {
  // Ama is 4th of 4 in the season after 3 gameweeks, then wins with 70.
  const weeks = [...[1, 2, 3].map((n) => week(n, scores(10, 60, 50, 40))), week(4, scores(70, 62, 50, 40))];
  const { main } = pickStories(weeks, 4, "final");

  assert.equal(main.type, "shock");
  assert.match(`${main.headline} ${main.detail}`, /4th in the season/);

  const texts = kindOf("shock").say.map((words) => words({ a: "Theophilus", b: "", n: 93, m: 18, gw: 14 }).join(" "));
  assert.ok(texts.includes("Theophilus came from the lower half to win. Theophilus was 18th in the season, then won the week with 93."));
  for (const text of texts) assert.match(text, /18th in the season/);
});

test("Boxing Day uses the real first kick-off, and looks ahead only before it", () => {
  const list = scores(60, 50);
  const boxing = kindOf("boxing-day");
  const read = (extra) => {
    const facts = gatherFacts([week(16, list), week(17, list, { kickOffs: ["2026-12-26T12:30:00Z", "2026-12-27T14:00:00Z"], ...extra })], 17);
    const found = boxing.find(facts);
    return [found, boxing.say.map((words) => words({ a: "", b: found.b, n: found.n, m: 0, gw: 17 }).join(" ")).join(" ")];
  };
  const time = new Date("2026-12-26T12:30:00Z").toTimeString().slice(0, 5);

  const [ahead, before] = read({ isFinal: false, entries: scores(null, null) });
  assert.equal(ahead.figure, "26 Dec");
  assert.ok(before.includes(`Matches on Boxing Day. Save some jollof for the ${time} kick-off.`));

  const [, after] = read({});
  assert.doesNotMatch(after, /Save some|starts at|Eat early/);
  assert.equal(boxing.find(gatherFacts([week(17, list, { kickOffs: ["2026-12-27T14:00:00Z"] })], 17)), null);
});

test("a winner with a season high gets both in the main story", () => {
  const low = scores(60, 58, 56, 54, 52, 50, 48, 46, 44, 42, 40, 38);
  const big = low.map((entry, index) => (index === 9 ? { ...entry, fplPoints: 122, sharksPoints: 122 } : entry));
  const { main } = pickStories([1, 2, 3, 4].map((gameweek) => week(gameweek, low)).concat(week(5, big)), 5, "final");

  assert.equal(main.type, "season-high-win");
  assert.ok(main.isWin);
});

test("team names lose broken characters and keep real emojis", async () => {
  const { cleanName } = await import("../names.ts");

  assert.equal(cleanName("We United \u2764\ufe0f\ufffd"), "We United \u2764\ufe0f");
  assert.equal(cleanName("Fire \u2764\ufe0f\u200d\ud83d"), "Fire \u2764\ufe0f");
  for (const name of ["Fire \u2764\ufe0f\u200d\ud83d\udd25", "Black Stars \ud83c\uddec\ud83c\udded", "B1N\u00a3Y F.C", "\ud835\udc35\ud835\udcc1", "\ud83d\udc4d\ud83c\udfff", "\ud83c\udff4\udb40\udc67\udb40\udc62\udb40\udc65\udb40\udc6e\udb40\udc67\udb40\udc7f"]) {
    assert.equal(cleanName(name), name);
  }
  assert.equal(cleanName("\ufffd"), "No name");
});
