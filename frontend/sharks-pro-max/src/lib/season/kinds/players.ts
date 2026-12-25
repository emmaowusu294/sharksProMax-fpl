import { own } from "../../stories/you";
import { isDoubled, minutes, shown, stat, sum, worth, type Facts, type Player } from "../facts";
import { asCaptain, cap, full, makeFamily, NO_TEAMS, pts, weeks, twice } from "../kind";

const goals = (p: Player) => stat(p, "goals_scored");
// How many of us had him on the pitch, in words.
const ofUs = (n: number) => (n === 0 ? "nobody here" : n === 1 ? "one of us" : `${n} of us`);
const captains = (f: Facts, p: Player) => f.ids.filter((id) => f.now(id).doubled?.p.id === p.id).length;
// The last gameweeks of a player, newest first. Stops where we do not know.
function lastWeeks(f: Facts, id: number): Player[] {
  const found: Player[] = [];
  for (let gw = f.g; gw > 0; gw--) {
    const player = f.player(id, gw);
    if (!player) break;
    found.push(player);
  }
  return found;
}
const countWhile = <T>(items: T[], test: (item: T) => boolean) => {
  const end = items.findIndex((item) => !test(item));
  return end === -1 ? items.length : end;
};
const biggest = <T extends { score: number }>(hits: T[], most = 1) => hits.sort((a, b) => b.score - a.score).slice(0, most);

export const PLAYERS = makeFamily("players", [
  {
    type: "hat-trick",
    find: (f) => biggest(f.playersNow().flatMap((p) => goals(p) >= 3
      ? [{ about: NO_TEAMS, score: 86 + cap(0, f.users(p.id).length, 8), figure: `${goals(p)}`, unit: "goals in one gameweek", players: [p.id], d: { p: full(p), n: goals(p), m: p.points, k: ofUs(f.users(p.id).length), c: captains(f, p) } }] : [])),
    say: (_, d) => [
      [`${d.p} scored ${d.n} goals in one gameweek.`, `${pts(d.m)}, for ${d.k}. ${d.c > 0 ? `As captain: ${d.c === 1 ? "one team" : `${d.c} teams`}, and that is double joy.` : "Nobody had him as captain. Ei."}`],
      [`${d.n} goals for ${d.p}.`, `On the pitch for ${d.k}, with ${pts(d.m)}.`],
      [`${d.p} had a day to remember: ${d.n} goals.`, `${pts(d.m)} for ${d.k}${d.c > 0 ? `, and ${d.c === 1 ? "one of those" : `${d.c} of those`} had him as captain` : ""}.`],
      [`${d.n} goals in one gameweek for ${d.p}, and ${pts(d.m)}.`, `Goal, goal, goal. Good news for ${d.k}.`],
      [`A hat-trick week for ${d.p}: ${d.n} goals.`, `${pts(d.m)}, and on the pitch for ${d.k}.`],
    ],
  },
  {
    type: "season-haul",
    find: (f) => {
      if (f.g < 4) return [];
      const [best, second] = [...f.playersNow()].sort((a, b) => b.points - a.points);
      const old = Math.max(...f.weeks.slice(0, -1).flatMap((week) => Array.from(f.season.players.get(week.gameweek)!.values(), (p) => p.points)));
      return best.points > old && best.points > (second?.points ?? 0) ? [{ about: NO_TEAMS, score: 92, figure: `${best.points}`, unit: "points, our season record", players: [best.id], d: { p: full(best), n: best.points, m: old, k: ofUs(f.users(best.id).length) } }] : [];
    },
    say: (_, d) => [
      [`${d.p} got ${pts(d.n)}, the most by any player in our teams this season.`, `The old best was ${d.m}, before any captain's double. He was on the pitch for ${d.k}.`],
      [`${d.p} got ${d.n}, a new record for one player this season.`, `Before the double. Nobody in our teams had more than ${d.m} until now.`],
      [`${pts(d.n)} for ${d.p}, and the best until now was ${d.m}.`, `Before any captain's double. We have not seen that this season.`],
      [`${d.n} points by one player, our season record: ${d.p}.`, `Before the double. Good for ${d.k}, who had him on the pitch.`],
      [`${d.p} broke the record in our teams: ${pts(d.n)}.`, `${d.m} was the highest before, without the double. Stand up and clap.`],
    ],
  },
  {
    type: "own-goal",
    find: (f) => biggest(f.playersNow().flatMap((p) => stat(p, "own_goals") > 0 && f.users(p.id).length > 0
      ? [{ about: NO_TEAMS, score: 66 + cap(0, f.users(p.id).length * 2, 22), figure: `${p.points}`.replace("-", "\u2212"), unit: p.points === 1 ? "point after an own goal" : "points after an own goal", players: [p.id], d: { p: full(p), n: p.points, k: ofUs(f.users(p.id).length) } }] : [])),
    say: (_, d) => [
      [`${d.p} scored this week, but in the wrong goal.`, `${pts(d.n)} for ${d.k}, after the minus.`],
      [`An own goal by ${d.p}.`, `He was on the pitch for ${d.k}, and finished with ${pts(d.n)}.`],
      [`${d.p} got an own goal this week.`, `A goal is a goal, except this one. ${pts(d.n)} for ${d.k}.`],
      [`${d.p} scored an own goal, and got ${pts(d.n)}.`, `He found the net. The wrong one. On the pitch for ${d.k}.`],
      [`One goal against his own team, and ${pts(d.n)}: ${d.p}.`, `It happens to the best. He was on the pitch for ${d.k}.`],
    ],
  },
  {
    type: "card-collector",
    find: (f) => biggest(f.g < 6 ? [] : f.playersNow().flatMap((p) => {
      const last = lastWeeks(f, p.id);
      const n = sum(last.map((week) => stat(week, "yellow_cards")));
      return last.length === f.g && n >= 4 && f.owners(p.id).length >= 2 ? [{ about: NO_TEAMS, score: cap(0, 50 + n * 5, 85), figure: `${n}`, unit: "yellow cards this season", players: [p.id], d: { p: full(p), n, g: f.g, k: ofUs(f.owners(p.id).length) } }] : [];
    })),
    say: (_, d) => [
      [`${d.p} has ${d.n} yellow cards this season.`, `Each one takes a point away. He is with ${d.k} right now.`],
      [`${d.n} yellow cards in ${d.g} gameweeks: ${d.p}.`, `The referee knows him by name. ${d.k[0].toUpperCase()}${d.k.slice(1)} still ${d.k === "one of us" ? "has" : "have"} him.`],
      [`${d.n} times yellow for ${d.p}.`, `All in ${d.g} gameweeks, and each one took a point. He is with ${d.k}.`],
      [`${d.p} collects cards like stamps: ${d.n} so far.`, `All in ${d.g} gameweeks. In the team of ${d.k} now.`],
      [`Another tackle, another card: ${d.p} is on ${d.n}.`, `He plays for ${d.k}. Somebody hold his arm.`],
    ],
  },
  {
    type: "keeper-beats-forwards",
    find: (f) => f.ids.flatMap((id) => {
      const { pitch } = f.now(id);
      const keeper = pitch.find((mate) => mate.p.role === 1)!;
      const attack = pitch.filter((mate) => mate.p.role === 4);
      const [n, m] = [shown(keeper), sum(attack.map(shown))];
      return attack.length >= 2 && n - m >= 3 ? [{ about: [id], score: 58 + cap(0, (n - m) * 3, 34), figure: `${n}`, unit: isDoubled(keeper) ? "points for the goalkeeper as captain" : "points for the goalkeeper", players: [keeper.p.id], d: { p: full(keeper.p), n, m, k: attack.length, c: isDoubled(keeper) ? 1 : 0, x: attack.some(isDoubled) ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} goalkeeper${d.c ? " and captain" : ""} got ${d.n}, and all the forwards together ${d.m}.`, `${d.p} did that alone against ${d.k} forwards.${d.c ? ` He got ${d.n / 2}, and that counts twice.` : twice(d.x)}`],
      [`${d.c ? "Captain " : ""}${d.p} beat ${own(t.a)} whole attack: ${d.n} to ${d.m}.`, `One man in goal, ${d.k} men in front of the other one.${d.c ? ` He got ${d.n / 2}, and that counts twice.` : twice(d.x)}`],
      [`${d.p} got ${pts(d.n)}${asCaptain(d.c)} in goal for ${t.a}. The ${d.k} forwards got ${d.m}.`, `We looked to the front, and the back answered.${d.c ? ` He got ${d.n / 2}, and that counts twice.` : twice(d.x)}`],
      [`${pts(d.n)} from goalkeeper${d.c ? " and captain" : ""} ${d.p}, ${d.m} from ${own(t.a)} ${d.k} forwards.`, `The best striker in this team wears gloves.${d.c ? ` He got ${d.n / 2}, and that counts twice.` : twice(d.x)}`],
      [`${own(t.a)} goalkeeper${d.c ? " and captain" : ""} beat the forwards ${d.n} to ${d.m}.`, `That was ${d.p}, against ${d.k} of them. Upside-down week.${d.c ? ` He got ${d.n / 2}, and that counts twice.` : twice(d.x)}`],
    ],
  },
  {
    type: "back-on-the-pitch",
    find: (f) => biggest(f.playersNow().flatMap((p) => {
      const n = countWhile(lastWeeks(f, p.id).slice(1), (week) => minutes(week) === 0);
      return minutes(p) > 0 && n >= 3 && p.points >= 5 ? [{ about: NO_TEAMS, score: 60 + cap(0, n * 3 + p.points, 34), figure: `${p.points}`, unit: "points on the way back", players: [p.id], d: { p: full(p), n, m: p.points, k: f.users(p.id).length, w: f.users(p.id).length > 0 ? `He was on the pitch for ${ofUs(f.users(p.id).length)}.` : "But nobody here had him on the pitch. Ei." } }] : [];
    })),
    say: (_, d) => [
      [`${d.p} played again after ${weeks(d.n)} without a minute.`, `And he got ${pts(d.m)} at once. ${d.w}`],
      [`${pts(d.m)} for ${d.p}, after ${weeks(d.n)} without a minute.`, `Look who is back. ${d.w}`],
      [`${weeks(d.n)} of nothing, then ${pts(d.m)}: ${d.p} is back.`, d.w],
      [`${d.p} had not played for ${weeks(d.n)}. This week he did.`, `${pts(d.m)}. ${d.w}`],
      [`Out of sight for ${weeks(d.n)}, and now ${pts(d.m)}: ${d.p}.`, `${d.w} Football does not forget.`],
    ],
  },
  {
    type: "scoring-run",
    find: (f) => biggest(f.playersNow().flatMap((p) => {
      const n = countWhile(lastWeeks(f, p.id), (week) => goals(week) > 0);
      return n >= 3 ? [{ about: NO_TEAMS, score: 56 + cap(0, n * 7, 38), figure: `${n}`, unit: "gameweeks in a row with a goal", players: [p.id], d: { p: full(p), n, m: sum(lastWeeks(f, p.id).slice(0, n).map(goals)), k: ofUs(f.owners(p.id).length) } }] : [];
    })),
    say: (_, d) => [
      [`${d.p} has scored in ${d.n} gameweeks in a row.`, `${d.m} goals in that time. He is with ${d.k}.`],
      [`${d.p} got a goal in each of the last ${d.n} gameweeks.`, `${d.m} goals in all. Nobody can stop him right now.`],
      [`${d.n} in a row: ${d.p} keeps scoring.`, `${d.m} goals in that run, for ${d.k}.`],
      [`Every gameweek a goal: ${d.p}, ${d.n} times in a row.`, `Do not wake him up.`],
      [`${d.p} is on fire: ${d.n} gameweeks in a row with a goal.`, `${d.m} in total. Happy days for ${d.k}.`],
    ],
  },
  {
    type: "scoring-defender",
    find: (f) => biggest(f.playersNow().flatMap((p) => p.role <= 2 && goals(p) > 0 && p.points >= 11
      ? [{ about: NO_TEAMS, score: 58 + cap(0, p.points * 1.5, 34), figure: `${p.points}`, unit: "points for a defender", players: [p.id], d: { p: full(p), r: p.role === 1 ? "goalkeeper" : "defender", n: goals(p), m: p.points, k: ofUs(f.users(p.id).length), b: f.owners(p.id).length - f.users(p.id).length } }] : [])),
    say: (_, d) => [
      [`${d.p}, a ${d.r}, scored ${d.n === 1 ? "one goal" : `${d.n} goals`} and got ${pts(d.m)}.`, `On the pitch for ${d.k}.`],
      [`${d.p} is there to stop goals, but he scored ${d.n === 1 ? "one" : d.n}.`, `${pts(d.m)} for ${d.k}.`],
      [`${pts(d.m)} from a ${d.r}: ${d.p}.`, `${d.n === 1 ? "A goal" : `${d.n} goals`} from the back${d.b > 0 ? `. ${d.b === 1 ? "One team" : `${d.b} teams`} left him on the bench` : ""}.`],
      [`${d.n === 1 ? "One goal" : `${d.n} goals`} by a ${d.r}: ${d.p}.`, `${pts(d.m)} for ${d.k}. Somebody forgot to tell him where he plays.`],
      [`${d.p} got ${pts(d.m)} with ${d.n === 1 ? "a goal" : `${d.n} goals`}, and he is a ${d.r}.`, `The strikers can take notes.`],
    ],
  },
  {
    type: "dry-attacker",
    find: (f) => biggest(f.playersNow().flatMap((p) => {
      const n = p.role >= 3 ? countWhile(lastWeeks(f, p.id), (week) => minutes(week) >= 45 && goals(week) + stat(week, "assists") === 0) : 0;
      const k = f.owners(p.id).length;
      return n >= 5 && k >= 3 ? [{ about: NO_TEAMS, score: 50 + cap(0, n * 4 + k, 40), figure: `${n}`, unit: "gameweeks without a goal or assist", players: [p.id], d: { p: full(p), n, k: ofUs(k), r: p.role === 4 ? "forward" : "midfielder" } }] : [];
    })),
    say: (_, d) => [
      [`${d.p} has played ${weeks(d.n)} without a goal or an assist.`, `He is still with ${d.k}.`],
      [`No goal and no assist for ${d.p} in ${weeks(d.n)}.`, `And he played every time. ${d.k[0].toUpperCase()}${d.k.slice(1)} ${d.k === "one of us" ? "is" : "are"} still waiting.`],
      [`${d.p}: ${weeks(d.n)} on the pitch, and still no goal and no assist.`, `Dry like harmattan lips. He is with ${d.k}.`],
      [`A ${d.r} without goals or assists for ${weeks(d.n)}: ${d.p}.`, `In the team of ${d.k}.`],
      [`${d.p} has zero goals and zero assists in ${weeks(d.n)}.`, `${d.k[0].toUpperCase()}${d.k.slice(1)} still ${d.k === "one of us" ? "believes" : "believe"}. When will it rain?`],
    ],
  },
  {
    type: "minus-player",
    find: (f) => biggest(f.playersNow().flatMap((p) => p.points < 0 && f.users(p.id).length > 0
      ? [{ about: NO_TEAMS, score: 60 - p.points * 5 + cap(0, f.users(p.id).length, 20), figure: `\u2212${-p.points}`, unit: p.points === -1 ? "point for playing" : "points for playing", players: [p.id], d: { p: full(p), n: -p.points, k: ofUs(f.users(p.id).length), c: captains(f, p) } }] : [])),
    say: (_, d) => [
      [`${d.p} finished the week on minus ${d.n}.`, `He was on the pitch for ${d.k}. An empty chair was better.`],
      [`Minus ${d.n} for ${d.p}.`, `${d.k[0].toUpperCase()}${d.k.slice(1)} started him, and lost points for it.`],
      [`${d.p} took points away this week: ${d.n} of them.`, `On the pitch for ${d.k}. Even zero was more.`],
      [`${d.p} got minus ${d.n} this week, for ${d.k}.`, `Some weeks a player gives nothing. This one asked for change.`],
      [`Below zero: ${d.p} got minus ${d.n}.`, `That hurt ${d.k}${d.c > 0 ? ", and with the armband it hurt twice" : ""}.`],
    ],
  },
  {
    type: "few-minutes",
    find: (f) => f.ids.flatMap((id) => {
      const mate = f.now(id).pitch.filter((item) => minutes(item.p) > 0 && minutes(item.p) <= 10 && item.p.matches.length === 1)
        .sort((a, b) => b.times - a.times || minutes(a.p) - minutes(b.p))[0];
      return mate ? [{ about: [id], score: 54 + (10 - minutes(mate.p)) * 2 + (mate.times === 2 ? 20 : 0), figure: `${minutes(mate.p)}`, unit: minutes(mate.p) === 1 ? "minute on the pitch" : "minutes on the pitch", players: [mate.p.id], d: { p: full(mate.p), n: minutes(mate.p), m: worth(mate), c: mate.times === 2 ? 1 : 0, b: Math.max(...f.now(id).bench.map((item) => item.p.points)) } }] : [];
    }),
    say: (t, d) => [
      [`${d.p} played ${d.n} minute${d.n === 1 ? "" : "s"} for ${t.a}, and got ${pts(d.m)}${asCaptain(d.c)}.`, `Enough to block the bench, where the best had ${d.b}.`],
      [`${d.n} minute${d.n === 1 ? "" : "s"}: that is all ${d.p} played.`, `He got ${pts(d.m)}${asCaptain(d.c)}, and no substitute could come in.`],
      [`${t.a} got ${d.n} minute${d.n === 1 ? "" : "s"} from ${d.p}, and ${pts(d.m)}${asCaptain(d.c)}.`, `The tea was still hot. No substitute could come in.`],
      [`A short shift for ${d.p}: ${d.n} minute${d.n === 1 ? "" : "s"}.`, `Because he played, nobody from ${own(t.a)} bench could take the place.`],
      [`${d.p} went home after ${d.n} minute${d.n === 1 ? "" : "s"}, with ${pts(d.m)}${asCaptain(d.c)} for ${t.a}.`, `He came, he saw. The bench had up to ${d.b}.`],
    ],
  },
  {
    type: "busy-goalkeeper",
    find: (f) => biggest(f.playersNow().flatMap((p) => p.role === 1 && stat(p, "saves") >= 7 && f.users(p.id).length > 0
      ? [{ about: NO_TEAMS, score: 54 + cap(0, stat(p, "saves") * 3, 34), figure: `${stat(p, "saves")}`, unit: "saves in one gameweek", players: [p.id], d: { p: full(p), n: stat(p, "saves"), m: p.points, k: ofUs(f.users(p.id).length) } }] : [])),
    say: (_, d) => [
      [`${d.p} made ${d.n} saves this week.`, `${pts(d.m)} for ${d.k}. That man needs new gloves.`],
      [`${d.n} saves by one goalkeeper: ${d.p}.`, `He was in goal for ${d.k}, and got ${pts(d.m)}.`],
      [`${d.n} saves this week, and ${pts(d.m)}: ${d.p}.`, `The busiest hands we have seen, for ${d.k}.`],
      [`They kept shooting, and ${d.p} kept saving: ${d.n} times.`, `That gave ${pts(d.m)}.`],
      [`${d.p} saved ${d.n} shots and got ${pts(d.m)}.`, `No time to rest. He was in goal for ${d.k}.`],
    ],
  },
]);
