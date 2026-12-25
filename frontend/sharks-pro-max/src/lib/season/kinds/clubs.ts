import { own } from "../../stories/you";
import { isDoubled, percent, sum, worth, type Facts, type Mate, type TeamWeek } from "../facts";
import { cap, CAPTAINS, makeFamily, NO_TEAMS, onlyBest, pts, twice } from "../kind";

function byClub(mates: Mate[], value: (mate: Mate) => number) {
  const found = new Map<string, { club: string; n: number; mates: Mate[] }>();
  for (const mate of mates) {
    if (!mate.p.club) continue;
    const item = found.get(mate.p.club) ?? { club: mate.p.club, n: 0, mates: [] };
    item.n += value(mate);
    item.mates.push(mate);
    found.set(mate.p.club, item);
  }
  return Array.from(found.values()).sort((a, b) => b.n - a.n);
}
const seasonMates = (f: Facts, id: number) => f.all(id).flatMap((week) => week.squad);
const allClubs = (f: Facts) => new Set(f.playersNow().flatMap((p) => p.matches.flatMap((match) => [match.home, match.away])));
const hasClub = (week: TeamWeek, club: string) => week.squad.filter((mate) => mate.p.club === club).length;

export const CLUBS = makeFamily("clubs", [
  {
    type: "club-share",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const mates = seasonMates(f, id);
      const [best] = byClub(mates, worth);
      const n = percent(best.n, sum(mates.map(worth)));
      return n >= 22 ? [{ about: [id], score: 44 + cap(0, n * 1.4, 46), figure: `${n}%`, unit: `of all points from ${best.club}`, d: { c: best.club, n, m: best.n } }] : [];
    }),
    say: (t, d) => [
      [`${d.n}% of ${own(t.a)} points came from ${d.c} players.`, `${pts(d.m)} this season. That club should send a thank-you card.${CAPTAINS}`],
      [`${t.a} got ${pts(d.m)} from ${d.c} players this season.`, `That is ${d.n}% of everything.${CAPTAINS}`],
      [`${pts(d.m)} of ${own(t.a)} season came from ${d.c}: ${d.n}%.`, `When they win, the house eats.${CAPTAINS}`],
      [`${d.c} gave ${t.a} ${d.n}% of all points so far.`, `${pts(d.m)} from one club. One leg carries the table.${CAPTAINS}`],
      [`${d.n} of every 100 points for ${t.a} came from ${d.c}.`, `${pts(d.m)} this season. A thank-you card is on its way.${CAPTAINS}`],
    ],
  },
  {
    type: "club-crash",
    find: (f) => f.ids.flatMap((id) => {
      const bad = byClub(f.now(id).pitch, worth).filter((item) => item.mates.length >= 3).sort((a, b) => a.n - b.n)[0];
      return bad && bad.n <= 5 ? [{ about: [id], score: 72 - bad.n * 2, figure: `${bad.n}`.replace("-", "\u2212"), unit: `${bad.n === 1 ? "point" : "points"} from ${bad.mates.length} players`, players: bad.mates.map((mate) => mate.p.id), d: { c: bad.club, n: bad.n, k: bad.mates.length, x: bad.mates.some(isDoubled) ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} ${d.k} players from ${d.c} got ${pts(d.n)} together.`, `A bad week to have so many.${twice(d.x)}`],
      [`${t.a} had ${d.k} players from ${d.c}, for only ${pts(d.n)}.`, `All the eggs were in one basket.${twice(d.x)}`],
      [`Only ${pts(d.n)} from ${d.k} ${d.c} players for ${t.a}.`, `One club, one bad day.${twice(d.x)}`],
      [`${d.c} gave ${t.a} only ${pts(d.n)} with ${d.k} players.`, `Not the help that was ordered.${twice(d.x)}`],
      [`${d.k} players from ${d.c}, and ${pts(d.n)}: that was ${own(t.a)} week.`, `When they sleep, the whole team feels it.${twice(d.x)}`],
    ],
  },
  {
    type: "club-feast",
    find: (f) => f.ids.flatMap((id) => {
      const good = byClub(f.now(id).pitch, worth).filter((item) => item.mates.length >= 2)[0];
      return good && good.n >= 26 ? [{ about: [id], score: 48 + cap(0, good.n, 44), figure: `${good.n}`, unit: `points from ${good.club}`, players: good.mates.map((mate) => mate.p.id), d: { c: good.club, n: good.n, k: good.mates.length, s: f.now(id).score, x: good.mates.some(isDoubled) ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${d.k} players from ${d.c} gave ${t.a} ${pts(d.n)} this week.`, `The whole score was ${d.s}. Somebody bring that club a drink.${twice(d.x)}`],
      [`${pts(d.n)} of ${own(t.a)} ${d.s} came from ${d.k} ${d.c} players.`, `One club did the work.${twice(d.x)}`],
      [`${t.a} had ${d.k} ${d.c} players, and got ${pts(d.n)} from them.`, `A good week to have them.${twice(d.x)}`],
      [`${t.a} got ${d.n} of ${pts(d.s)} from one club: ${d.c}.`, `Only ${d.k} players did that.${twice(d.x)}`],
      [`${d.c} brought ${t.a} ${pts(d.n)} with ${d.k} players.`, `One good gameweek, and the pot is full.${twice(d.x)}`],
    ],
  },
  {
    type: "club-of-the-week",
    find: (f) => {
      const best = onlyBest(byClub(f.ids.flatMap((id) => f.now(id).squad), worth), (item) => item.n);
      const share = best ? percent(best.n, sum(f.ids.flatMap((id) => f.now(id).squad.map(worth)))) : 0;
      return best && share >= 18 ? [{ about: NO_TEAMS, score: 56 + cap(0, share, 32), figure: `${share}%`, unit: "of all our points", d: { c: best.club, n: best.n, k: share } }] : [];
    },
    say: (_, d) => [
      [`${d.c} fed our group this week: ${pts(d.n)} for all of us together.`, `That is ${d.k}% of everything we got.${CAPTAINS}`],
      [`${d.c} gave our teams ${pts(d.n)} this week, more than any club.`, `Captains counted twice.`],
      [`${d.k}% of our points this week came from ${d.c}.`, `${pts(d.n)} over all our teams.${CAPTAINS}`],
      [`${pts(d.n)} from ${d.c} for all of us together this week.`, `We should all send a thank-you card.${CAPTAINS}`],
      [`No club gave us more this week than ${d.c}.`, `${pts(d.n)} together, ${d.k} of every 100.${CAPTAINS}`],
    ],
  },
  {
    type: "empty-club",
    find: (f) => {
      const owned = new Set(f.playersNow().map((p) => p.club));
      const empty = Array.from(allClubs(f)).filter((club) => club && !owned.has(club)).sort();
      return empty.length > 0 && empty.length <= 2 ? [{ about: NO_TEAMS, score: 72, figure: "0", unit: "players in our whole group", d: { c: empty.join(" or "), n: f.ids.length, k: f.ids.length * 15 } }] : [];
    },
    say: (_, d) => [
      [`Not one of us has a player from ${d.c}.`, `${d.n} teams, ${d.k} places, and nobody wanted one.`],
      [`Zero of our ${d.n} teams have a player from ${d.c}.`, `No thank you, says the whole group.`],
      [`${d.k} places in our group, and zero went to ${d.c}.`, `If they win big, we will all look away.`],
      [`Our ${d.n} teams have no ${d.c} player at all.`, `Not one believer in the whole house.`],
      [`${d.c} have no player in any of our ${d.n} teams.`, `A club without friends in our group.`],
    ],
  },
  {
    type: "both-sides",
    find: (f) => f.ids.flatMap((id) => {
      const matches = new Map<string, { h: string; w: string; home: Mate[]; away: Mate[] }>();
      for (const mate of f.now(id).pitch) for (const match of mate.p.matches) {
        const item = matches.get(`${match.home}-${match.away}`) ?? { h: match.home, w: match.away, home: [], away: [] };
        if (mate.p.club === match.home) item.home.push(mate);
        if (mate.p.club === match.away) item.away.push(mate);
        matches.set(`${match.home}-${match.away}`, item);
      }
      const best = Array.from(matches.values()).filter((item) => item.home.length >= 2 && item.away.length >= 2)
        .sort((a, b) => b.home.length + b.away.length - a.home.length - a.away.length)[0];
      if (!best) return [];
      const all = [...best.home, ...best.away];
      return [{ about: [id], score: cap(0, 50 + all.length * 5, 90), figure: `${best.home.length}\u2013${best.away.length}`, unit: "players on both sides", players: all.map((mate) => mate.p.id), d: { h: best.h, w: best.w, x: best.home.length, y: best.away.length, k: all.length, n: sum(all.map(worth)), c: all.some(isDoubled) ? 1 : 0 } }];
    }),
    say: (t, d) => [
      [`${t.a} had ${d.x} players at ${d.h} and ${d.y} at ${d.w}, who met this week.`, `${pts(d.n)} together. Hard to know when to shout.${twice(d.c)}`],
      [`${pts(d.n)} for ${t.a} from ${d.h} against ${d.w}, with players on both sides.`, `${d.x} against ${d.y}. A family matter.${twice(d.c)}`],
      [`${d.k} players in one match, on both sides: ${t.a} got ${pts(d.n)}.`, `It was ${d.h} against ${d.w}.${twice(d.c)}`],
      [`${own(t.a)} ${d.k} players met in ${d.h} against ${d.w}: ${pts(d.n)} in all.`, `${d.x} for one side, ${d.y} for the other. Impossible to lose, or to win.${twice(d.c)}`],
      [`${d.h} against ${d.w}: ${t.a} had ${d.x} there and ${d.y} here, for ${pts(d.n)}.`, `A divided house.${twice(d.c)}`],
    ],
  },
  {
    type: "club-loyal",
    find: (f) => f.g < 8 ? [] : f.ids.flatMap((id) => {
      if (!f.isWhole(id)) return [];
      const club = byClub(f.now(id).squad, () => 1).find((item) => f.real(id).every((week) => hasClub(week, item.club) >= 2));
      return club ? [{ about: [id], score: 60 + club.mates.length * 4, figure: `${f.g}`, unit: `gameweeks with ${club.club}`, d: { c: club.club, g: f.g, n: sum(seasonMates(f, id).filter((mate) => mate.p.club === club.club).map(worth)) } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have had at least 2 players from ${d.c} since gameweek 1.`, `All ${d.g} gameweeks, Free Hits not counted. ${pts(d.n)} so far.${CAPTAINS}`],
      [`${t.a} have had 2 or more ${d.c} players in all ${d.g} gameweeks.`, `Free Hits not counted. A love story, with ${pts(d.n)}.${CAPTAINS}`],
      [`${t.a} got ${pts(d.n)} from ${d.c}, with 2 or more players every week.`, `All season long, Free Hits aside. There is always a seat for them.${CAPTAINS}`],
      [`${d.c} players gave ${t.a} ${pts(d.n)}, at least 2 of them every gameweek.`, `Since gameweek 1, Free Hits aside. Two fixed seats.${CAPTAINS}`],
      [`${d.g} gameweeks, and never fewer than 2 ${d.c} players for ${t.a}.`, `Free Hits aside. ${t.They} never leave the house without them.${CAPTAINS}`],
    ],
  },
  {
    type: "never-club",
    find: (f) => {
      if (f.g < 8) return [];
      const top = byClub(f.ids.flatMap((id) => seasonMates(f, id)), worth).slice(0, 4);
      return f.ids.filter(f.isWhole).flatMap((id) => top.flatMap((item, index) => f.all(id).some((week) => hasClub(week, item.club) > 0)
        ? [] : [{ about: [id], score: 86 - index * 4, figure: "0", unit: `players from ${item.club}`, d: { c: item.club, k: index + 1, g: f.g, m: Math.round(item.n / f.ids.filter((other) => f.all(other).some((week) => hasClub(week, item.club) > 0)).length) } }]).slice(0, 1));
    },
    say: (t, d) => [
      [`${t.a} have never had a player from ${d.c} this season.`, `The teams that did got ${pts(d.m)} from there on average.`],
      [`${d.g} gameweeks, and not one ${d.c} player for ${t.a}.`, `For our group it is the number ${d.k} club for points.`],
      [`${t.a} have had zero ${d.c} players in ${d.g} gameweeks.`, `The others got about ${pts(d.m)} each from that club. Never, says this house.`],
      [`Not one ${d.c} player for ${t.a} all season.`, `The rest of us could not resist, and got about ${pts(d.m)} each.`],
      [`Zero players from ${d.c} so far: ${t.a}.`, `${d.g} gameweeks. No calls, no messages.`],
    ],
  },
  {
    type: "season-club",
    find: (f) => {
      if (f.g < 6) return [];
      const clubs = byClub(f.ids.flatMap((id) => seasonMates(f, id)), worth);
      const share = percent(clubs[0].n, sum(clubs.map((item) => item.n)));
      return clubs[1] && clubs[0].n > clubs[1].n ? [{ about: NO_TEAMS, score: 64, figure: `${share}%`, unit: "of all our points this season", d: { c: clubs[0].club, n: clubs[0].n, k: share, c2: clubs[1].club, m: clubs[1].n } }] : [];
    },
    say: (_, d) => [
      [`${d.c} have given our group ${pts(d.n)} this season, more than any club.`, `${d.c2} are second with ${d.m}.${CAPTAINS}`],
      [`${d.k}% of all our points this season came from ${d.c}.`, `They carry our group.${CAPTAINS}`],
      [`${pts(d.n)} from ${d.c} this season, for all of us together.`, `Next is ${d.c2} with ${d.m}. The favourite kitchen of our group.${CAPTAINS}`],
      [`No club gave us more this season than ${d.c}: ${d.k}% of everything.`, `${pts(d.n)} over all our teams, captains counted twice.`],
      [`${d.c} brought us ${pts(d.n)} so far, and ${d.c2} ${d.m}.`, `If they take a day off, our whole group feels it.${CAPTAINS}`],
    ],
  },
  {
    type: "one-match-feast",
    find: (f) => {
      const all = f.ids.flatMap((id) => {
        const matches = new Map<string, { h: string; w: string; n: number; ids: number[] }>();
        for (const mate of f.now(id).pitch) for (const match of mate.p.matches) {
          const item = matches.get(`${match.home}-${match.away}`) ?? { h: match.home, w: match.away, n: 0, ids: [] };
          item.n += match.points * mate.times;
          item.ids.push(mate.p.id);
          matches.set(`${match.home}-${match.away}`, item);
        }
        const best = Array.from(matches.values()).sort((a, b) => b.n - a.n)[0];
        return best && best.n >= 32 ? [{ about: [id], score: 44 + cap(0, best.n, 48), figure: `${best.n}`, unit: "points from one match", players: best.ids, d: { h: best.h, w: best.w, n: best.n, k: best.ids.length, s: f.now(id).score, c: f.now(id).pitch.some((mate) => isDoubled(mate) && best.ids.includes(mate.p.id)) ? 1 : 0 } }] : [];
      });
      return all;
    },
    say: (t, d) => [
      [`One match gave ${t.a} ${pts(d.n)}: ${d.h} against ${d.w}.`, `${d.k === 1 ? "One player was" : `${d.k} players were`} in it. The whole week was ${d.s}.${twice(d.c)}`],
      [`${d.n} of ${own(t.a)} ${pts(d.s)} came from ${d.h} against ${d.w}.`, `90 minutes that made the week.${twice(d.c)}`],
      [`${pts(d.n)} from one match for ${t.a}: ${d.h} against ${d.w}.`, `Worth watching again.${twice(d.c)}`],
      [`90 minutes, ${pts(d.n)}: that was ${d.h} against ${d.w} for ${t.a}.`, `The other matches gave the rest of the ${d.s}.${twice(d.c)}`],
      [`${d.h} against ${d.w} gave ${t.a} ${pts(d.n)} of ${d.s}.`, `One pot, everybody full.${twice(d.c)}`],
    ],
  },
]);
