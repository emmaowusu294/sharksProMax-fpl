// Stories that you can see on a pitch. A second calculation works out every
// number again, for 400 made-up teams, and reads every wording.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { findPitchStories, listDrafts, findBetterTeam } = await import("./stories.ts");
const { markTeam, plain, speak } = await import("../stories/you.ts");
const { checkPlain, checkRepeat, checkTeams } = await import("../stories/you.check.mjs");

let seed = 3;
const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const upTo = (count) => Math.floor(random() * count);

const FORMATIONS = [[3, 4, 3], [3, 5, 2], [4, 3, 3], [4, 4, 2], [4, 5, 1], [5, 2, 3], [5, 3, 2], [5, 4, 1]];

// Always 2 goalkeepers, 5 defenders, 5 midfielders and 3 forwards, like FPL.
function makeTeam({ chip = null, hasSubs = false } = {}) {
  const line = FORMATIONS[upTo(8)];
  const roles = [1, ...line.flatMap((count, index) => Array(count).fill(index + 2))];
  const bench = [1, ...[5, 5, 3].flatMap((all, index) => Array(all - line[index]).fill(index + 2))];
  const captain = upTo(11);
  const players = [...roles, ...bench].map((role, index) => {
    const isClean = random() < 0.5;
    const club = upTo(7);
    return {
      id: index + 1, name: `Pla${"abcdefghijklmno"[index]}`, club: `Club${"ABCDEFG"[club]}`, clubCode: "ARS", role, position: index + 1,
      isCaptain: index === captain, isViceCaptain: index === (captain + 1) % 11, times: index > 10 ? 0 : index === captain ? 2 : 1,
      points: random() < 0.2 ? upTo(3) - 2 : 1 + upTo(16),
      matches: [{ matchId: club, state: "over", minutes: 90, kickoffTime: "2026-12-20T14:00:00Z", reasons: isClean ? [{ name: "clean_sheets", count: 1, points: 4 }] : [] }],
    };
  });
  const sum = players.reduce((total, player) => total + player.points * player.times, 0);
  return {
    entryId: 7, teamName: "Red City", managerName: "Memab", note: null, transferCost: 4, sharksPoints: sum - 4, chip, addsUp: true, players,
    subs: hasSubs ? [{ inId: 3, outId: 13 }] : [],
  };
}

// Tries every group of 11 with the captain in it.
function bestEleven({ players }) {
  const worth = (player) => player.points * (player.times === 2 ? 2 : 1);
  const doubled = players.find((player) => player.times === 2);
  const keepers = players.filter((player) => player.role === 1);
  const others = players.filter((player) => player.role > 1);
  let top = -Infinity;
  for (const keeper of doubled.role === 1 ? [doubled] : keepers) {
    for (let a = 0; a < 13; a++) for (let b = a + 1; b < 13; b++) for (let c = b + 1; c < 13; c++) {
      const ten = others.filter((_, index) => ![a, b, c].includes(index));
      const count = (role) => ten.filter((player) => player.role === role).length;
      if (count(2) < 3 || count(3) < 2 || count(4) < 1 || (doubled.role > 1 && !ten.includes(doubled))) continue;
      top = Math.max(top, worth(keeper) + ten.reduce((sum, player) => sum + worth(player), 0));
    }
  }
  return top;
}

test("every story is right, in every wording", () => {
  const seen = {};

  for (let round = 0; round < 400; round++) {
    const team = makeTeam({ chip: round % 9 === 0 ? "bboost" : null, hasSubs: round % 5 === 0 });
    const isFinal = round % 3 !== 0;
    const owners = { gameweekId: 5, teamCount: 9, owners: Object.fromEntries(team.players.map(({ id }) => [id, random() < 0.2 ? 1 : 4])) };
    const pitch = team.players.slice(0, 11);
    const worth = (player) => player.points * player.times;
    const counted = [...pitch].sort((a, b) => b.points - a.points || a.position - b.position);
    const most = Math.max(...pitch.map(worth));
    const total = pitch.reduce((sum, player) => sum + worth(player), 0);

    const expect = {
      best: (d) => d.players.every((p) => worth(p) === most) && d.figure === `${most}`,
      club: (d) => {
        const sums = {};
        for (const p of pitch) sums[p.club] = (sums[p.club] ?? 0) + worth(p);
        const [first, second] = Object.values(sums).sort((a, b) => b - a);
        return `${first}` === d.figure && first !== second && sums[d.players[0].club] === first && d.players.every((p) => p.points !== 0);
      },
      captain: (d) => team.players.every((p) => p.points <= d.players[0].points) && d.players[0].isCaptain && d.figure === `${d.players[0].points * 2}`,
      only: (d) => owners.owners[d.players[0].id] === 1 && pitch.every((p) => owners.owners[p.id] !== 1 || p.points <= d.players[0].points),
      defence: (d) => pitch.filter((p) => p.role < 3 && p.matches[0].reasons.length > 0).length === Number(d.figure),
      everyone: () => isFinal && pitch.every((p) => p.points > 0) && team.subs.length === 0,
      bench: (d) => isFinal && team.chip !== "bboost" && d.figure === `+${bestEleven(team) - total}` && d.players.every((p) => p.position > 11),
    };

    for (const { kind, draft } of listDrafts({ team, name: markTeam("Red City"), isFinal, soFar: isFinal ? "" : " so far", counted, owners })) {
      if (!draft) continue;
      seen[kind] = (seen[kind] ?? 0) + 1;
      assert.ok(expect[kind](draft), `${kind}, round ${round}`);
      assert.ok(draft.say.length >= 4 && new Set(draft.say.map(String)).size === draft.say.length, kind);

      for (const say of draft.say) {
        const words = speak(...say);
        const text = plain(words.join(" "));
        checkTeams(words.join(" "), [team], kind);
        checkRepeat(words, kind);
        checkPlain(plain(words[0]), ["Red City"], kind);
        assert.doesNotMatch(text, /undefined|NaN|money|cash|\bpay|\bbuy|cedi/i, text);
        // The club comes with the first mention of a player. A sum has no room.
        if (kind !== "club") for (const [, name] of text.matchAll(/(Pla[a-o])(?! \(Club)/g)) assert.fail(`${name} without a club: ${text}`);
        if (!isFinal && ["best", "club"].includes(kind) && !text.includes("so far")) assert.ok(draft.say.some((other) => other.join().includes("so far")), text);
      }
    }
  }
  for (const kind of ["best", "club", "captain", "only", "defence", "everyone", "bench"]) assert.ok(seen[kind] > 3, `${kind} came up ${seen[kind]} times`);
});

test("the same story always has the same words and its own id", () => {
  const team = makeTeam();
  const one = findPitchStories(team, 5, true, null);
  assert.deepEqual(one, findPitchStories(team, 5, true, null));
  assert.equal(new Set(one.map((story) => story.id)).size, one.length);
  // Without the owners nobody can say "the player nobody else had".
  assert.ok(one.every((story) => story.type !== "pitch-only"));
});

test("a better team needs all 15 players and their places", () => {
  const team = makeTeam();
  assert.equal(findBetterTeam({ ...team, players: team.players.slice(0, 11) }), null);
  assert.equal(findBetterTeam({ ...team, players: team.players.map((player) => ({ ...player, role: 0 })) }), null);
});
