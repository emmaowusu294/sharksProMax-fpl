import { own } from "../../stories/you";
import { listTeams, pointsDuel } from "../../stories/week";
import { isDoubled, percent, shown, sum, worth, type Facts } from "../facts";
import { cap, full, makeFamily, NO_TEAMS, ordinal, pts, times, twice } from "../kind";

const weekDuel = (f: Facts, a: number, b: number) => pointsDuel([[a, f.now(a).score], [b, f.now(b).score]]);

export const NUMBERS = makeFamily("numbers", [
  {
    type: "same-twice",
    find: (f) => f.ids.flatMap((id) => {
      const { score } = f.now(id);
      const n = f.streak(id, (week) => week.score === score);
      return n >= 2 ? [{ about: [id], score: 60 + (n - 2) * 25, figure: `${score}`, unit: `points, ${n} times in a row`, d: { n: score, k: n, x: f.now(id).place, y: f.at(id, f.g - 1)!.place } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} got ${d.n} again, exactly like last week.`, `Same number, other place: ${ordinal(d.y)} then, ${ordinal(d.x)} now.`],
      [`${d.n} last week, and ${d.n} this week for ${t.a}.`, `Copy, paste.`],
      [`Exactly the same score ${d.k} weeks in a row for ${t.a}.`, `${pts(d.n)}, and ${ordinal(d.x)} this time.`],
      [`${t.a} got ${d.n} ${times(d.k)} in a row.`, `${t.They} found a number and stick to it.`],
      [`${t.a} scored ${d.n} again, the same as last week.`, `What are the chances?`],
    ],
  },
  {
    type: "three-the-same",
    find: (f) => {
      const groups = new Map<number, number[]>();
      for (const id of f.ids) groups.set(f.now(id).score, [...(groups.get(f.now(id).score) ?? []), id]);
      const [best] = Array.from(groups).filter(([, ids]) => ids.length >= 3).sort((a, b) => b[1].length - a[1].length || b[0] - a[0]);
      return best ? [{ about: NO_TEAMS, score: 56 + best[1].length * 6, figure: `${best[1].length}\u00d7`, unit: `${best[0]} points`, d: { n: best[0], k: best[1].length, ids: best[1].slice(0, 4) } }] : [];
    },
    say: (t, d) => {
      const names = listTeams(d.ids.map(t.name));
      const rest = d.k > d.ids.length ? `, and ${d.k - d.ids.length} more` : "";
      return [
        [`${d.k} of us finished on exactly ${pts(d.n)}.`, `${names}${rest}. Same score, no fighting please.`],
        [`${d.k} teams got ${d.n} this week, the same number to the point.`, `${names}${rest}. Same score, no fighting please.`],
        [`One score, ${d.k} teams: ${d.n}.`, `${names}${rest}.`],
        [`${d.k} teams on one mat this week, all on ${d.n}.`, `${names}${rest}.`],
        [`${d.n} points each for ${d.k} of our teams.`, `${names}${rest}. Our group likes that number.`],
      ];
    },
  },
  {
    type: "exactly-average",
    find: (f) => {
      const near = f.ids.filter((id) => Math.abs(f.now(id).score - f.average()) < 0.5);
      return near.length === 1 && f.ids.length >= 6 ? [{ about: near, score: 64, figure: `${f.now(near[0]).score}`, unit: "points, exactly our average", d: { n: f.now(near[0]).score, x: f.now(near[0]).place, m: f.ids.length } }] : [];
    },
    say: (t, d) => [
      [`${t.a} scored ${d.n}, exactly the average of our group.`, `Not good, not bad. Right in the middle of the road.`],
      [`${pts(d.n)} for ${t.a}, and our average was the same.`, `The most normal score of the week.`],
      [`${d.n} for ${t.a}, and ${d.n} on average for all of us.`, `Nobody else was that exact.`],
      [`${t.a} hit our average on the dot: ${d.n}.`, `To find the middle, look here.`],
      [`${t.a} got ${d.n}, the average of the group, for ${ordinal(d.x)} place.`, `Warm water, not hot, not cold.`],
    ],
  },
  {
    type: "mirror",
    find: (f) => f.pairs((a, b) => {
      const [x, y] = [f.now(a).score, f.now(b).score];
      return x > y && y >= 12 && x < 100 && `${x}` === `${y}`.split("").reverse().join("") ? { about: [a, b], score: 58 + cap(0, (x - y) / 3, 16), figure: `${x}\u2013${y}`, unit: "mirror scores", duel: weekDuel(f, a, b), d: { x, y } } : null;
    }).slice(0, 3),
    say: (t, d) => [
      [`${d.x} and ${d.y}: ${t.a} and ${t.b} scored each other's number backwards.`, `Football has a sense of humour.`],
      [`${d.x} for ${t.a}, ${d.y} for ${t.b}: the same digits backwards.`, `Put a mirror between them.`],
      [`${t.a} got ${d.x}, and ${t.b} got ${d.y}, the same number backwards.`, `${pts(d.x - d.y)} between them.`],
      [`${t.a} and ${t.b} had the same digits, ${d.x} and ${d.y}.`, `Only the order was different. One team would like to turn the shirt around.`],
      [`${t.b} had ${own(t.a)} score backwards: ${d.y}, not ${d.x}.`, `One number, two sides of the street.`],
    ],
  },
  {
    type: "favourite-number",
    find: (f) => f.g < 6 ? [] : f.ids.flatMap((id) => {
      const { score } = f.now(id);
      const hits = f.all(id).filter((week) => week.score === score);
      return hits.length >= 3 ? [{ about: [id], score: 60 + hits.length * 6, figure: `${hits.length}\u00d7`, unit: `${score} points`, d: { n: score, k: hits.length, g: hits.map((week) => week.gw).slice(0, -1).join(" and "), one: hits.length - 1 } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} scored ${d.n} for the ${ordinal(d.k)} time this season.`, `Nobody plans that. A favourite number, clearly.`],
      [`${d.n} again! ${t.a} have now had that score ${times(d.k)}.`, `Also in gameweeks ${d.g}.`],
      [`${d.k} times this season ${t.a} got exactly ${d.n}.`, `Some teams have a lucky number.`],
      [`${t.a} have now scored ${d.n} in ${d.k} different gameweeks.`, `Before this it was in gameweeks ${d.g}. It is getting serious.`],
      [`${d.n} again for ${t.a}, like in gameweeks ${d.g}.`, `No need to ask for a number here.`],
    ],
  },
  {
    type: "same-total",
    find: (f) => f.g < 4 ? [] : f.pairs((a, b) => a < b && f.total(a) === f.total(b)
      ? { about: [a, b], score: 78, figure: `${f.total(a)}`, unit: "points each this season", duel: pointsDuel([[a, f.total(a)], [b, f.total(b)]], "season "), d: { n: f.total(a), g: f.g, x: f.place(a)! } } : null),
    say: (t, d) => [
      [`After ${d.g} gameweeks, ${t.a} and ${t.b} have exactly the same total.`, `${pts(d.n)} each. Not one point apart.`],
      [`${d.n} and ${d.n}: ${t.a} and ${t.b} are level in the season.`, `Together that is ${ordinal(d.x)} place.`],
      [`${t.a} and ${t.b} both stand on ${pts(d.n)} after ${d.g} gameweeks.`, `Not one point could separate them.`],
      [`${t.a} and ${t.b} share ${ordinal(d.x)} place, with ${pts(d.n)} each.`, `One seat, two teams.`],
      [`${pts(d.n)} each in the season for ${t.a} and ${t.b}.`, `Two roads, one total. The next gameweek may split it.`],
    ],
  },
  {
    type: "exact-double",
    find: (f) => f.ids.flatMap((id) => {
      const last = f.at(id, f.g - 1);
      return last && last.score >= 20 && f.now(id).score === last.score * 2 ? [{ about: [id], score: 72, figure: "2\u00d7", unit: "the score of last week", d: { x: last.score, y: f.now(id).score } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} scored exactly double this week: from ${d.x} to ${d.y}.`, `The mathematics teacher is proud.`],
      [`${t.a} got ${d.x} last week, and exactly twice that now: ${d.y}.`, `Ask the mathematics teacher.`],
      [`${d.y} for ${t.a}, exactly double the ${d.x} of last week.`, `Twice as good, to the point.`],
      [`${t.a} doubled last week's ${d.x} to ${d.y}.`, `Next week ${d.y * 2}, please.`],
      [`${d.y} after ${d.x}: ${t.a} doubled the score, to the point.`, `Not almost, but exactly.`],
    ],
  },
  {
    type: "all-the-same",
    find: (f) => f.ids.flatMap((id) => {
      const counts = new Map<number, number>();
      for (const mate of f.now(id).pitch) counts.set(shown(mate), (counts.get(shown(mate)) ?? 0) + 1);
      const [value, n] = Array.from(counts).sort((a, b) => b[1] - a[1])[0];
      return n >= 6 && value >= 0 ? [{ about: [id], score: cap(0, 50 + n * 5, 94), figure: `${n}\u00d7`, unit: pts(value), players: f.now(id).pitch.filter((mate) => shown(mate) === value).map((mate) => mate.p.id), d: { n, m: value, s: f.now(id).score, c: value !== 0 && f.now(id).pitch.some((mate) => isDoubled(mate) && shown(mate) === value) ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${d.n} of ${own(t.a)} 11 players show exactly ${pts(d.m)} each.`, `More than half the team spoke with one voice.${twice(d.c)}`],
      [`${d.n} of ${own(t.a)} 11 got the same number: ${d.m}.`, `It looks like a printing error, but it is real.${twice(d.c)}`],
      [`${d.n} of ${own(t.a)} players agreed on ${d.m}.`, `They must have held a meeting. The team score was ${d.s}.${twice(d.c)}`],
      [`${d.n} times ${d.m} on one pitch for ${t.a}.`, `The team score was ${d.s}. Copy, paste.${twice(d.c)}`],
      [`${t.a} had ${d.n} players with ${pts(d.m)}.`, `Same number, down the whole team sheet.${twice(d.c)}`],
    ],
  },
  {
    type: "captain-carried",
    find: (f) => f.ids.flatMap((id) => {
      const { doubled, squad, score } = f.now(id);
      const n = doubled ? percent(worth(doubled), sum(squad.map(worth))) : 0;
      return doubled && n >= 42 ? [{ about: [id], score: 50 + cap(0, n - 20, 42), figure: `${n}%`, unit: "of the points from the captain", players: [doubled.p.id], d: { p: full(doubled.p), n, m: worth(doubled), s: score } }] : [];
    }),
    say: (t, d) => [
      [`${d.n}% of ${own(t.a)} points came from captain ${d.p}.`, `He gave ${d.m}. The other ten watched from close by.`],
      [`${pts(d.m)} of ${own(t.a)} ${d.s} came from captain ${d.p}.`, `He carried the team on his back.`],
      [`Captain ${d.p} gave ${t.a} ${pts(d.m)}, or ${d.n}% of the score.`, `One captain, ten passengers.`],
      [`${t.a} got ${d.s}, and ${d.m} of that from captain ${d.p}.`, `Take him away, and little is left.`],
      [`${d.p} gave ${t.a} ${d.n}% of the points with the armband.`, `${pts(d.m)} from one man.`],
    ],
  },
  {
    type: "place-is-gameweek",
    find: (f) => f.g < 4 ? [] : f.ids.flatMap((id) => f.now(id).place === f.g && f.place(id) === f.g
      ? [{ about: [id], score: 74, figure: ordinal(f.g), unit: "in the week and in the season", d: { g: f.g, n: f.now(id).score } }] : []),
    say: (t, d) => [
      [`Gameweek ${d.g}: ${t.a} came ${ordinal(d.g)}, and are ${ordinal(d.g)} in the season.`, `Three times the same number. Somebody tell the village elder.`],
      [`${t.a} are ${ordinal(d.g)} this week and ${ordinal(d.g)} in the season, in gameweek ${d.g}.`, `${d.g}, ${d.g} and ${d.g}.`],
      [`${t.a} were ${ordinal(d.g)} this week, and stand ${ordinal(d.g)} in the season.`, `And it was gameweek ${d.g}. That cannot be planned.`],
      [`In gameweek ${d.g}, ${t.a} came ${ordinal(d.g)} and stand ${ordinal(d.g)} in the season.`, `The number follows ${t.them}.`],
      [`${ordinal(d.g)} this week, ${ordinal(d.g)} in the season, gameweek ${d.g}: ${t.a}.`, `The score that made it fit: ${d.n}. A small miracle.`],
    ],
  },
  {
    type: "half-and-half",
    find: (f) => f.ids.flatMap((id) => {
      const { pitch } = f.now(id);
      const [n, m] = [sum(pitch.filter((mate) => mate.p.role <= 2).map(worth)), sum(pitch.filter((mate) => mate.p.role > 2).map(worth))];
      return n === m && n >= 20 ? [{ about: [id], score: 62 + cap(0, n / 4, 14), figure: `${n}\u2013${n}`, unit: "back against front", d: { n, c: pitch.some(isDoubled) ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} back and front got exactly the same: ${d.n} each.`, `Goalkeeper and defenders on one side, midfield and attack on the other.${twice(d.c)}`],
      [`${d.n} from ${own(t.a)} back, ${d.n} from the front.`, `The scale did not move at all.${twice(d.c)}`],
      [`${t.a} got ${pts(d.n)} from the back and ${d.n} from the front.`, `Goalkeeper and defenders against the rest. Perfect balance.${twice(d.c)}`],
      [`${own(t.a)} defence got ${d.n}, and midfield and attack ${d.n} too.`, `A happy marriage. The goalkeeper helped at the back.${twice(d.c)}`],
      [`${d.n} against ${d.n} between ${own(t.a)} back and front.`, `Nobody can complain here.${twice(d.c)}`],
    ],
  },
]);
