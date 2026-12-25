import { own } from "../../stories/you";
import { listNames } from "../../stories/week";
import { isDoubled, sum, worth, type Facts } from "../facts";
import { asCaptain, cap, full, makeFamily, pts, twice, weeks, weeksTwice } from "../kind";

const ROLE = ["", "goalkeeper", "defender"];
const crowd = (f: Facts, gw = f.g) => {
  const favourite = f.favourite(gw);
  return favourite && favourite.count >= favourite.of * 0.4 ? favourite : null;
};
// Only when both of them played with the armband.
const captainPoints = (f: Facts, id: number, gw: number) => f.at(id, gw)!.captain.p.points;

export const BOLD = makeFamily("bold", [
  {
    type: "bold-right",
    find: (f) => {
      const top = crowd(f);
      return !top ? [] : f.ids.flatMap((id) => {
        const { captain } = f.now(id);
        const n = captain.p.points - top.p.points;
        return captain.p.id !== top.p.id && n >= 5 ? [{ about: [id], score: 54 + cap(0, n * 2, 40), figure: `+${n * 2}`, unit: "points on the crowd", players: [captain.p.id], d: { p: full(captain.p), q: full(top.p), n: captain.p.points * 2, m: top.p.points * 2, k: top.count } }] : [];
      });
    },
    say: (t, d) => [
      [`${d.k} of us chose ${d.q} as captain. ${t.a} went another way, and were right.`, `${d.p} got ${d.n} with the armband, against ${d.m}.`],
      [`${own(t.a)} own captain ${d.p} got ${d.n}. The group's favourite got ${d.m}.`, `That was ${d.q}. Going another way worked.`],
      [`Captain ${d.p} gave ${t.a} ${pts(d.n)}, against ${d.m} from ${d.q}.`, `Everybody looked the other way. Respect.`],
      [`${pts(d.n)} from captain ${d.p} for ${t.a}, and ${d.m} for ${d.k} of us with ${d.q}.`, `Brave captain, good captain.`],
      [`${t.a} chose captain ${d.p}, and got ${pts(d.n - d.m)} more than the favourite.`, `${d.q} got ${d.m} for ${d.k} of us. That one can be framed.`],
    ],
  },
  {
    type: "bold-wrong", own: true,
    find: (f) => {
      const top = crowd(f);
      return !top ? [] : f.ids.flatMap((id) => {
        const { captain } = f.now(id);
        const n = top.p.points - captain.p.points;
        return captain.p.id !== top.p.id && n >= 6 ? [{ about: [id], score: 52 + cap(0, n * 2, 36), figure: `\u2212${n * 2}`, unit: "points on the crowd", players: [captain.p.id], d: { p: full(captain.p), q: full(top.p), n: captain.p.points * 2, m: top.p.points * 2, k: top.count } }] : [];
      });
    },
    say: (t, d) => [
      [`${own(t.a)} captain ${d.p} got ${d.n}, and the favourite ${d.q} got ${d.m}.`, `${d.k} of us had the favourite. We go again.`],
      [`${d.k} of us had captain ${d.q} with ${d.m}. ${t.a} had ${d.p} with ${d.n}.`, `Being brave does not always bring points.`],
      [`${t.a} got ${pts(d.m - d.n)} less than the favourite captain gave.`, `${d.p} got ${d.n}, and ${d.q} got ${d.m}. The crowd was right this time.`],
      [`Captain ${d.p} gave ${t.a} ${pts(d.n)}, and ${d.q} gave ${d.k} of us ${d.m}.`, `A bold choice that did not work.`],
      [`${pts(d.n)} from ${own(t.a)} own captain ${d.p}, against ${d.m} for the crowd.`, `${d.k} of us had ${d.q}. Next time.`],
    ],
  },
  {
    type: "against-the-group",
    find: (f) => f.ids.flatMap((id) => {
      const tries = f.all(id).flatMap((week) => {
        const top = crowd(f, week.gw);
        return top && top.p.id !== week.captain.p.id ? [captainPoints(f, id, week.gw) - top.p.points] : [];
      });
      const n = tries.filter((gap) => gap > 0).length;
      return tries.length >= 5 && n / tries.length >= 0.55 ? [{ about: [id], score: 56 + cap(0, (n / tries.length) * 30 + tries.length, 36), figure: `${n}`, unit: `of ${tries.length} times right`, d: { n, m: tries.length } }] : [];
    }),
    say: (t, d) => [
      [`${own(t.a)} own captain beat the group's favourite ${d.n} of ${d.m} times.`, `Going another way often works here.`],
      [`${t.a} went against the favourite captain ${d.m} times this season.`, `${d.n} of those times it was the better choice. Maybe we should listen.`],
      [`${d.n} of ${d.m} times, ${own(t.a)} different captain got more than the favourite.`, `Going alone suits this team.`],
      [`${t.a} chose another captain than the group ${d.m} times, and won ${d.n}.`, `That is not luck any more.`],
      [`${d.n} times this season ${t.a} had a better captain than the favourite.`, `Out of ${d.m} tries. Maybe we should listen.`],
    ],
  },
  {
    type: "only-mine",
    find: (f) => f.ids.length < 6 ? [] : f.ids.flatMap((id) => {
      const mine = f.now(id).pitch.filter((mate) => f.owners(mate.p.id).length === 1 && mate.times > 0).sort((a, b) => worth(b) - worth(a));
      const n = sum(mine.map(worth));
      return mine.length >= 2 && n >= 14 ? [{ about: [id], score: 50 + cap(0, n * 1.3, 42), figure: `${n}`, unit: "points nobody else had", players: mine.map((mate) => mate.p.id), d: { n, k: mine.length, c: mine.some(isDoubled) ? 1 : 0, names: mine.length > 3 ? `${mine.slice(0, 3).map((mate) => full(mate.p)).join(", ")} and ${mine.length - 3} more` : listNames(mine.map((mate) => full(mate.p))) } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} had ${d.k} players that nobody else had, for ${pts(d.n)}.`, `${d.names}.${twice(d.c)}`],
      [`${pts(d.n)} came from ${d.k} players that only ${t.a} have.`, `${d.names}. A private farm.${twice(d.c)}`],
      [`Only ${t.a} had these ${d.k} players, and they gave ${pts(d.n)}.`, `${d.names}. Nobody else looked there.${twice(d.c)}`],
      [`${d.k} secret players gave ${t.a} ${pts(d.n)} this week.`, `${d.names}. No other team had them.${twice(d.c)}`],
      [`${t.a} got ${pts(d.n)} from ${d.k} players that no other team had.`, `${d.names}. ${t.They} shop where nobody else shops.${twice(d.c)}`],
    ],
  },
  {
    type: "without-hurt",
    find: (f) => f.ids.length < 8 ? [] : f.playersNow().flatMap((p) => {
      const owners = f.owners(p.id);
      const without = f.ids.filter((id) => !owners.some((week) => week.id === id));
      if (without.length === 0 || without.length > 3 || p.points < 8) return [];
      return without.map((id) => ({ about: [id], score: 62 + cap(0, p.points * 2, 34) - without.length * 3, figure: `${p.points}`, unit: "points for almost everybody", d: { p: full(p), n: p.points, m: owners.length, k: without.length } }));
    }),
    say: (t, d) => [
      [`${d.m} of us had ${d.p}. ${t.a} did not, and he got ${pts(d.n)}.`, `That is a party with no invitation.`],
      [`${d.p} got ${pts(d.n)} for ${d.m} teams, but not for ${t.a}.`, `${d.k === 1 ? "The only team without him" : `Only ${d.k} teams did not have him`}.`],
      [`${pts(d.n)} from ${d.p} for ${d.m} of us, and nothing for ${t.a}.`, `${t.They} had to watch the others eat.`],
      [`${t.a} missed ${pts(d.n)}, because ${t.they} do not have ${d.p}.`, `${d.k === 1 ? "No other team is without him" : `Only ${d.k} teams are without him`}. ${d.m} of us had him.`],
      [`No ${d.p} for ${t.a}, and he chose this week to get ${pts(d.n)}.`, `${d.m} other teams had him.`],
    ],
  },
  {
    type: "without-happy",
    find: (f) => f.ids.length < 8 ? [] : f.playersNow().flatMap((p) => {
      const owners = f.owners(p.id);
      const without = f.ids.filter((id) => !owners.some((week) => week.id === id));
      if (without.length === 0 || without.length > 3 || p.points > 1) return [];
      return without.map((id) => ({ about: [id], score: 72 - without.length * 4, figure: `${p.points}`.replace("-", "\u2212"), unit: `point${p.points === 1 ? "" : "s"} missed`, d: { p: full(p), n: p.points, m: owners.length, k: without.length } }));
    }),
    say: (t, d) => [
      [`${d.m} of us had ${d.p}. ${t.a} did not, and missed nothing.`, `He got ${pts(d.n)} this week.`],
      [`${t.a} do not have ${d.p}, and he got ${pts(d.n)}.`, `The right choice this week. ${d.m} teams did have him.`],
      [`${pts(d.n)} from ${d.p}, and ${t.a} are ${d.k === 1 ? "the only team" : `one of ${d.k} teams`} without him.`, `${t.They} slept well.`],
      [`${d.p} gave ${d.m} teams ${pts(d.n)}. ${t.a} were not one of them.`, `Sometimes the best transfer is the one that never happened.`],
      [`${d.m} teams got ${pts(d.n)} from ${d.p}. ${t.a} do not have him.`, `Staying away was right this time.`],
    ],
  },
  {
    type: "secret-weapon",
    find: (f) => f.g < 5 || f.ids.length < 6 ? [] : f.ids.flatMap((id) => {
      const best = f.now(id).squad
        .filter(({ p }) => f.ids.every((other) => other === id || !f.all(other).some((week) => week.has.has(p.id))))
        .map(({ p }) => ({ p, n: f.gave(id, p.id), c: f.led(id, p.id), m: f.all(id).filter((week) => week.has.has(p.id)).length }))
        .sort((a, b) => b.n - a.n)[0];
      return best && best.n >= 12 ? [{ about: [id], score: 58 + cap(0, best.n, 34), figure: `${best.n}`, unit: "points from a secret player", players: [best.p.id], d: { p: full(best.p), short: best.p.name, n: best.n, m: best.m, c: best.c } }] : [];
    }),
    say: (t, d) => [
      [`Only ${t.a} have had ${d.p} this season, and he gave ${pts(d.n)}.`, `Not one other team has ever had him.${weeksTwice(d.c)}`],
      [`${d.p} has given ${t.a} ${pts(d.n)}, and no other team ever had him.`, `A secret, until now.${weeksTwice(d.c)}`],
      [`${pts(d.n)} in ${weeks(d.m)}: only ${t.a} ever trusted ${d.p}.`, `The rest of us never asked.${weeksTwice(d.c)}`],
      [`${pts(d.n)} from a player nobody else has ever had: ${d.p}.`, `${t.a} found him first, and still have him alone.${weeksTwice(d.c)}`],
      [`${d.p} has ${pts(d.n)} for ${t.a}, and zero for all the others.`, `Nobody else has had him this season.${weeksTwice(d.c)}`],
    ],
  },
  {
    type: "first-to-spot",
    find: (f) => f.g < 6 ? [] : f.playersNow().flatMap((p) => {
      const n = f.owners(p.id).length;
      if (n < Math.max(5, f.ids.length * 0.3)) return [];
      const first = f.weeks.find((week) => f.owners(p.id, week.gameweek).length > 0)!.gameweek;
      const early = f.owners(p.id, first);
      // Then nobody else for at least two gameweeks, and the finder still has him.
      const next = f.weeks.find((week) => f.owners(p.id, week.gameweek).some((item) => item.id !== early[0].id))?.gameweek ?? f.g;
      return early.length === 1 && first > 1 && next - first >= 2 && f.owners(p.id).some((week) => week.id === early[0].id)
        ? [{ about: [early[0].id], score: 64 + cap(0, n, 26), figure: `${next - first}`, unit: "gameweeks before the rest", players: [p.id], d: { p: full(p), m: first, k: next, n } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} had ${d.p} in gameweek ${d.m}, before all of us.`, `The next team came in gameweek ${d.k}, and now ${d.n} of us have him.`],
      [`${d.n} of us have ${d.p} now. ${t.a} had him first.`, `In gameweek ${d.m} there was no queue yet.`],
      [`${t.a} had ${d.p} ${weeks(d.k - d.m)} before anybody else.`, `Since gameweek ${d.m}. The rest came when he was cool.`],
      [`The first to trust ${d.p} were ${t.a}, in gameweek ${d.m}.`, `Now he is in ${d.n} of our teams. Somebody should say thank you.`],
      [`${t.a} were alone with ${d.p} from gameweek ${d.m} to ${d.k}.`, `Now ${d.n} of us have him. Somebody has good eyes.`],
    ],
  },
  {
    type: "odd-captain",
    find: (f) => f.ids.flatMap((id) => {
      const { captain } = f.now(id);
      return captain.p.role <= 2 && captain.times === 2 ? [{ about: [id], score: 66 + cap(0, captain.p.points * 2, 26), figure: `${worth(captain)}`, unit: "points as captain", players: [captain.p.id], d: { p: full(captain.p), r: ROLE[captain.p.role], n: worth(captain), k: f.ids.filter((other) => f.now(other).captain.p.role <= 2).length } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} gave the armband to a ${d.r}, ${d.p}, and got ${d.n}.`, `${d.k === 1 ? "No other team dared this" : `${d.k} of us dared this`}.`],
      [`${pts(d.n)} from a ${d.r} as captain: ${d.p}, for ${t.a}.`, `Different, but why not.`],
      [`${own(t.a)} captain was a ${d.r}: ${d.p}, with ${pts(d.n)}.`, `The forwards were not amused.`],
      [`${t.a} made ${d.r} ${d.p} captain, for ${pts(d.n)}.`, `${t.They} looked past all the forwards.`],
      [`Not a striker, but ${d.r} ${d.p} was ${own(t.a)} captain: ${pts(d.n)}.`, `With the double, that is.`],
    ],
  },
  {
    type: "with-the-crowd",
    find: (f) => f.ids.flatMap((id) => {
      const n = f.streak(id, (week) => f.favourite(week.gw)?.p.id === week.captain.p.id);
      return n >= 6 ? [{ about: [id], score: 50 + cap(0, n * 2.5, 34), figure: `${n}`, unit: "times the group's captain", d: { n } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} have picked the group's favourite captain ${d.n} times in a row.`, `Safety first. The seat belt is always on.`],
      [`${d.n} gameweeks in a row, ${t.a} chose the group's most popular captain.`, `No drama, no secrets.`],
      [`${t.a} and the group have had the same captain ${d.n} times in a row.`, `The favourite is good enough here. Nobody walks alone.`],
      [`For ${weeks(d.n)} in a row, ${t.a} took the captain that most of us took.`, `Safety in numbers.`],
      [`${own(t.a)} last ${d.n} captains were all the favourite of the group.`, `Where the group goes, ${t.they} go too.`],
    ],
  },
  {
    type: "late-to-the-party",
    find: (f) => f.g < 3 ? [] : f.ids.flatMap((id) => {
      const moves = f.moves(id);
      const late = moves?.ins.filter((mate) => mate.times > 0 && f.owners(mate.p.id, f.g - 1).length >= f.ids.length * 0.5 && worth(mate) <= 2)
        .sort((a, b) => f.owners(b.p.id, f.g - 1).length - f.owners(a.p.id, f.g - 1).length)[0];
      const isNew = late && !f.all(id).some((week) => week.gw < f.g && week.has.has(late.p.id));
      return late && isNew ? [{ about: [id], score: 70, figure: `${worth(late)}`, unit: worth(late) === 1 ? "point on arrival" : "points on arrival", players: [late.p.id], d: { p: full(late.p), n: worth(late), m: f.owners(late.p.id, f.g - 1).length, c: isDoubled(late) ? 1 : 0 } }] : [];
    }),
    say: (t, d) => [
      [`${t.a} finally bought ${d.p}, and he got ${pts(d.n)}${asCaptain(d.c)}.`, `${d.m} teams already had him. A cold welcome.`],
      [`${d.m} of us had ${d.p}. ${t.a} joined this week, and he got ${pts(d.n)}${asCaptain(d.c)}.`, `Football has jokes too.`],
      [`${t.a} bought ${d.p} this week, and he got ${pts(d.n)}${asCaptain(d.c)}.`, `He was in ${d.m} teams last week already. Late to the party.`],
      [`Only ${pts(d.n)}${asCaptain(d.c)} from ${d.p} in his first week for ${t.a}.`, `${d.m} teams had him before. ${t.They} could not resist any more.`],
      [`${d.p} was in ${d.m} teams before ${t.a} bought him, and then he got ${d.n}${asCaptain(d.c)}.`, `The food was finished when the door opened.`],
    ],
  },
]);
