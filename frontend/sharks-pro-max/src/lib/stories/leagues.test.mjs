// Nothing may depend on who is a member today: made-up leagues of every size,
// strange names, somebody new in the middle of the season, and who is in next.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { pickAll, pickStories } = await import("./pick.ts");
const { writeOpening } = await import("./opening.ts");
const { getTeamsIn, makeNextWeek } = await import("./weeks.ts");
const { plain, splitTeams } = await import("./you.ts");
const { cleanNames, matchesSearch } = await import("../names.ts");
const { getListState, makeEntriesText, showsCard } = await import("../entries.ts");
const { formatDeadline, makeWhatsAppText } = await import("../scores.ts");
const { pickLive } = await import("../live/pick.ts");
const { checkTeams } = await import("./you.check.mjs");

const NOTE = "Joined in gameweek 10. This week counts as 0.";

function makeLeague(size, { nameOf = (id) => `Side ${id}`, count = 16, joinedLate = [] } = {}) {
  let seed = size + 3;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

  return Array.from({ length: count }, (_, index) => ({
    gameweek: index + 1, month: `Month ${Math.ceil((index + 1) / 4)}`, kickOffs: [], isFinal: true, hasEntries: true, zeros: [],
    entries: Array.from({ length: size }, (_, place) => {
      const entryId = place + 1;
      const isLate = joinedLate.includes(entryId) && index < 9;
      const points = isLate ? 0 : 20 + Math.floor(random() * 70);
      return {
        entryId, managerName: `Human ${entryId}`, teamName: nameOf(entryId), rank: null, entrantRank: null, hasLeft: false, isProvisional: false,
        note: isLate ? NOTE : null, isIn: !isLate && random() < 0.7, chipUsed: null,
        fplPoints: points, transferCost: 0, tripleCaptainExtra: 0, benchBoostPoints: 0, sharksPoints: points,
      };
    }),
  })).map((week) => ({ ...week, hasEntries: week.entries.some((entry) => entry.isIn) }));
}

const all = ({ main, shorts }) => [main, ...shorts].filter(Boolean);

for (const size of [1, 5, 31, 50, 60]) {
  test(`a league of ${size} works, for every team in it`, () => {
    const weeks = makeLeague(size);
    const last = weeks.at(-1);

    for (const meId of [null, ...last.entries.map((entry) => entry.entryId)]) {
      for (const story of [...pickAll(weeks.slice(-3), meId).values()].flatMap(all)) {
        const text = `${story.headline} ${story.detail}`;
        checkTeams(text, last.entries, story.type);
        assert.doesNotMatch(plain(text), /undefined|NaN|\bnull\b|[\u0000-\u0008]/, story.type);
      }
    }

    for (const me of last.entries) {
      const { title } = writeOpening(weeks, me, "final");
      const total = (id) => weeks.reduce((sum, week) => sum + week.entries[id - 1].sharksPoints, 0);
      const place = 1 + last.entries.filter((entry) => total(entry.entryId) > total(me.entryId)).length;
      assert.match(plain(title), new RegExp(`^${me.teamName}, you are (joint )?${place}(st|nd|rd|th) in the season\\.$`));
    }

    // The last team is on the list to copy too.
    const text = makeEntriesText({ gameweekId: 17, deadline: "2026-12-26T11:00:00Z", isAfterDeadline: false, people: last.entries.map((entry) => ({ ...entry, id: `${entry.entryId}`, isIn: true })) });
    assert.equal(text.match(/✅/g).length, size);
    assert.ok(text.includes(`Side ${size} ✅`));
  });
}

test("somebody who joins in the middle of the season is only in the later stories", () => {
  const weeks = makeLeague(12, { joinedLate: [12] });
  for (const [gameweek, stories] of pickAll(weeks)) {
    if (gameweek < 10) assert.ok(all(stories).every((story) => !story.stars.includes(12) && !story.headline.includes("Side 12\u0003")), `gameweek ${gameweek}`);
  }

  // Everyone in means: everyone who was a member that week.
  const early = weeks.slice(0, 1).map((week) => ({ ...week, entries: week.entries.map((entry) => ({ ...entry, isIn: entry.note === null })) }));
  assert.ok(all(pickStories(early, 1, "final")).some((story) => story.type === "everyone-in"));
  assert.match(plain(writeOpening(weeks, weeks.at(-1).entries[11], "final").title), /^Side 12, you are (joint )?\d+/);
});

test("strange team names work everywhere", () => {
  const arabic = "\u0627\u0644\u0623\u0633\u0648\u062f";
  const raw = ["United", "United", "", "\ud83e\udd88\ud83d\udd25 FC", arabic, "WWWWWWWWWWWWWWWWWWWW", "11:11", "Deen_11", "$& $1", "a*b", "Blue F.C.", "\u0002sneaky\u0003"];
  const names = raw.map((teamName, index) => JSON.parse(JSON.stringify({ entryId: index + 1, teamName }), cleanNames).teamName);
  // Without a name we show the FPL number, and nobody can fake our marks.
  assert.equal(names[2], "Team 3");
  assert.equal(names[11], "sneaky");

  const weeks = makeLeague(12, { nameOf: (id) => names[id - 1] });
  for (const meId of [null, 1, 2, 5]) {
    for (const story of [...pickAll(weeks, meId).values()].flatMap(all)) {
      const text = `${story.headline} ${story.detail}`;
      checkTeams(text, weeks[0].entries, story.type);
      for (const part of splitTeams(text)) if (part.isTeam) assert.ok(names.includes(part.text), part.text);
    }
  }

  const people = weeks[0].entries.map((entry) => ({ ...entry, id: `${entry.entryId}`, isIn: true, entrantRank: 1 }));
  const list = makeEntriesText({ gameweekId: 1, deadline: "2026-12-26T11:00:00Z", isAfterDeadline: true, people });
  assert.equal(list.match(/United ✅/g).length, 2);
  assert.ok(list.includes(`\u2068${arabic}\u2069 ✅`));
  assert.ok(!list.includes("Deadline"));
  assert.ok(makeWhatsAppText({ gameweekId: 1, winnerIsFinal: true, winners: [3], entries: people }, null).includes("Winner: Team 3 (Human 3)*"));
});

test("search finds the person and the team, also in fancy letters", () => {
  assert.ok(matchesSearch("ama", "Ama Serwaa", "A-Team"));
  assert.ok(matchesSearch(" a-t", "Ama Serwaa", "A-Team"));
  assert.ok(matchesSearch("black", "Kofi", "\ud835\udcd1\ud835\udcf5\ud835\udcea\ud835\udcec\ud835\udcf4 Stars"));
  assert.ok(matchesSearch("ode", "\u00d3d\u00e9 Mensah", "Saints"));
  assert.ok(matchesSearch("", "Ama", "A-Team"));
  assert.ok(!matchesSearch("saints", "Ama Serwaa", "A-Team"));
});

// ---- Who is in for the next gameweek ---------------------------------------

const teamsIn = (weeks, ids) => ids.map((id) => ({ entryId: id, teamName: weeks[0].entries[id - 1]?.teamName ?? `Side ${id}`, managerName: `Human ${id}` }));
const ahead = (weeks, ids, meId = null) => {
  const next = makeNextWeek(17, { weeks, months: {}, kickOffs: {} }, teamsIn(weeks, ids));
  return { next, stories: pickStories([...weeks, next], 17, "before", meId) };
};
const winnersOf = (week) => {
  const best = Math.max(...week.entries.filter((entry) => entry.isIn).map((entry) => entry.sharksPoints));
  return week.entries.filter((entry) => entry.isIn && entry.sharksPoints === best).map((entry) => entry.entryId);
};

test("stories about who is in come up, and never name somebody who is not", () => {
  const seen = new Set();
  for (let size = 6; size < 60; size++) {
    const weeks = makeLeague(size);
    for (let turn = 0; turn < 6; turn++) {
      const ids = weeks[0].entries.map((entry) => entry.entryId).filter((id) => (id * 7 + turn * 3 + size) % 5 < 3 || (turn > 2 && winnersOf(weeks.at(-1)).includes(id)));
      for (const story of all(ahead(weeks, ids).stories)) {
        if (!["winner-back", "top-two-in", "rivals-in", "back-again", "near-record"].includes(story.type)) continue;
        seen.add(story.type);
        const text = `${story.headline} ${story.detail}`;
        for (const part of splitTeams(text)) if (part.isTeam) assert.ok(ids.some((id) => `Side ${id}` === part.text), `${story.type}: ${text}`);
        assert.doesNotMatch(text, /first to join|earliest|missing|not in\b|still out|without/i);
      }
    }
  }
  assert.deepEqual([...seen].sort(), ["back-again", "near-record", "rivals-in", "top-two-in", "winner-back"]);
});

test("with nobody marked yet there is no story about who is in", () => {
  const { next, stories } = ahead(makeLeague(20), []);
  assert.equal(next.hasEntries, false);
  assert.ok(!all(stories).some((story) => ["winner-back", "top-two-in", "rivals-in", "back-again", "near-record"].includes(story.type)));
});

test("a member who joined after the last gameweek can be in", () => {
  const { next } = ahead(makeLeague(5), [2, 6]);
  assert.deepEqual(next.entries.filter((entry) => entry.isIn).map((entry) => entry.teamName), ["Side 2", "Side 6"]);
});

test("the list on Home is open until the deadline, and says nothing too early", () => {
  const deadline = "2026-12-26T11:00:00Z";
  const next = (count) => ({ gameweekId: 17, deadline, changedAt: null, teams: Array.from({ length: count }, (_, entryId) => ({ entryId })) });
  const at = Date.parse;

  assert.equal(getListState(next(0), at("2026-12-26T10:59:59Z")), "open");
  assert.equal(getListState(next(0), at("2026-12-26T11:00:00Z")), "closed");
  assert.ok(showsCard(next(0), false, at("2026-12-24T11:00:00Z")));
  assert.ok(!showsCard(next(0), true, at("2026-12-24T11:00:00Z")));
  assert.ok(showsCard(next(0), true, at("2026-12-25T12:00:00Z")));
  assert.ok(!showsCard(next(0), false, at("2026-12-26T11:00:01Z")));
  // FPL needs a while to move on after the deadline. The list stays until then.
  assert.ok(showsCard(next(3), false, at("2026-12-26T11:30:00Z")));
  assert.ok(!showsCard({ gameweekId: null, deadline: null, changedAt: null, teams: [] }, false, 0));
  // The list of another gameweek is never used.
  assert.deepEqual(getTeamsIn(next(3), 18), []);
  assert.equal(getTeamsIn(next(3), 17).length, 3);
});

test("the deadline reads like a person says it", () => {
  const time = new Date(2026, 11, 26, 11, 0);
  assert.equal(formatDeadline(time.toISOString(), new Date(2026, 11, 24).getTime()), "Saturday, 11:00");
  assert.equal(formatDeadline(time.toISOString(), new Date(2026, 11, 10).getTime()), "Saturday 26 December, 11:00");
});

test("the entries list looks like the old one, with teams only and no money", () => {
  const people = [["Zed", "Saints", true], ["Ama", "A-Team", true], ["Kofi", "Blue FC", false]].map(([managerName, teamName, isIn], index) => ({ id: `${index}`, entryId: index + 1, managerName, teamName, isIn }));
  const deadline = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const text = makeEntriesText({ gameweekId: 17, deadline, isAfterDeadline: false, people });

  assert.equal(text, `🦈 SHARKS PRO MAX — GAMEWEEK 17\n\n🏆 Participants\n\n1. A-Team ✅\n2. Saints ✅\n\n2 teams are in for this gameweek.\nDeadline: ${formatDeadline(deadline)}`);
  assert.doesNotMatch(text, /paid|pay|money|Zed|Ama|Blue/i);
});

test("Home tells the stories about who is in, with live data too", () => {
  const weeks = makeLeague(20);
  const board = { gameweekId: 16, isProvisional: false, hasEntries: true, winners: [], entries: weeks.at(-1).entries };
  const live = { gameweekId: 16, phase: "after", nextGameweekId: 17, nextDeadline: "2026-12-26T11:00:00Z", board, teams: [], players: [], matches: [] };
  const ids = weeks.at(-1).entries.map((entry) => entry.entryId);
  const read = (next) => pickLive(live, weeks, { weeks, months: {}, kickOffs: {} }, pickStories(weeks, 16, "final"), null, Date.parse("2026-12-24T12:00:00Z"), next).league.map((story) => story.type);

  assert.ok(read({ gameweekId: 17, deadline: null, changedAt: null, teams: teamsIn(weeks, ids) }).includes("winner-back"));
  assert.ok(!read(null).includes("winner-back"));
});
