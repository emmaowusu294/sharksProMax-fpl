import { listNames, listTeams, ordinal, pts, unitOf } from "../stories/week";
import { own, wordsFor } from "../stories/you";
import { placeIn, placesBeforeToday, type LiveFacts, type Owned, type Side } from "./facts";
import { dayWord, full, playersLeft, sideDuel, topTwo, type Draft, type LiveKind } from "./kinds";

// The drama of a match day: who took the lead, who can only watch, and who is
// about to come in from the bench. The setting for the new stories also turns
// these off. Nothing here is final, so every one of them says that.

const NOT_FINAL = "Not final yet";

type Line = Omit<Draft, "look" | "label"> & Partial<Pick<Draft, "look">>;
const draft = (line: Line): Draft => ({ look: line.figure ? "number" : "line", label: NOT_FINAL, ...line });

const idOf = (side: Side) => side.entry.entryId;
const captainId = (side: Side) => side.captain.player.id;

// The player that FPL will bring in for somebody who did not play. null when it
// is not certain, for example because an earlier bench player still has to play.
export function findComingIn(facts: LiveFacts, side: Side): { out: Owned; in: Owned } | null {
  const didPlay = (item: Owned) => facts.count(item.player, "minutes") > 0;
  const isMissing = (item: Owned) => facts.isDone(item.player) && !didPlay(item);
  const pitch = side.squad.filter((item) => item.plays);
  const missing = pitch.filter(isMissing);

  // Without the captain the vice-captain counts twice, and that is another sum.
  if (side.team.chip === "bboost" || missing.length !== 1 || missing[0].pick.isCaptain) return null;
  const [out] = missing;
  const bench = side.squad.filter((item) => !item.plays).sort((a, b) => a.pick.position - b.pick.position);

  for (const item of bench) {
    const isKeeper = item.player.role === 1;
    if (isKeeper !== (out.player.role === 1)) continue;

    // FPL needs exactly 1 goalkeeper, and at least 3 defenders, 2 midfielders and 1 forward.
    const roles = [...pitch.filter((other) => other !== out), item].map((other) => other.player.role);
    const has = (role: number) => roles.filter((other) => other === role).length;
    if (has(1) !== 1 || has(2) < 3 || has(3) < 2 || has(4) < 1) continue;

    if (didPlay(item)) return { out, in: item };
    if (!facts.isDone(item.player)) return null;
  }
  return null;
}

// First and second before the first match of today, and now.
function findLeaders(f: LiveFacts) {
  const known = f.race.filter((side) => side.team.pointsBeforeToday !== null);
  if (known.length < 3 || known.length < f.race.length || !f.today) return null;
  const before = [...known].sort((a, b) => b.team.pointsBeforeToday! - a.team.pointsBeforeToday!);
  const isClear = before[0].team.pointsBeforeToday! > before[1].team.pointsBeforeToday!;
  return isClear ? { old: before[0], day: dayWord(f.today, f) } : null;
}

const onlyWith = (side: Side, other: Side) =>
  side.left.filter((item) => !other.squad.some((x) => x.plays && x.player.id === item.player.id));

export const DRAMA_KINDS: LiveKind[] = [
  {
    type: "lead-change", theme: "race", when: ["live", "between", "done"],
    find: (f) => {
      const leaders = findLeaders(f);
      const top = topTwo(f);
      if (!leaders || !top || leaders.old === top.first) return [];
      const { old, day } = leaders;
      const { first } = top;
      const gap = first.points - old.points;
      return [draft({
        key: `${idOf(first)}-${idOf(old)}`, score: 92, star: idOf(first), duel: sideDuel(first, old), figure: `+${gap}`, unit: `${unitOf(gap)} ahead now`,
        say: [
          [`${first.name} took first place from ${old.name} ${day}.`, `${pts(gap)} between the two now. Not final yet.`],
          [`New leaders ${day}: ${first.name}, with ${pts(first.points)}.`, `${old.name} were first when the day started, and have ${old.points}. Not final yet.`],
          [`${old.name} started the day in first place, but now ${first.name} are there.`, `The gap is ${pts(gap)}, and it can still change.`],
          [`First place has moved: from ${old.name} to ${first.name}.`, `It happened ${day}, and the gap is ${pts(gap)}. Hold your chair.`],
          [`${first.name} went past ${old.name} into first place ${day}.`, `${first.points} to ${old.points} so far. Nobody should celebrate yet.`],
        ],
      })];
    },
  },
  {
    type: "fallen-leader", theme: "movement", when: ["live", "between"],
    find: (f) => {
      const leaders = findLeaders(f);
      if (!leaders) return [];
      const { old, day } = leaders;
      const place = placeIn(f.race, old);
      const gap = f.race[0].points - old.points;
      if (place < 3) return [];
      return [draft({
        key: `${idOf(old)}-${place}`, score: 74 + Math.min(12, place * 2), star: idOf(old), figure: ordinal(place), unit: "from 1st this morning",
        say: [
          [`${old.name} went from 1st to ${ordinal(place)} ${day}.`, `First place is ${pts(gap)} away now. Not final yet.`],
          [`From the top to ${ordinal(place)} place in one day: ${old.name}.`, `The gap to first is ${pts(gap)} so far. Football, eh.`],
          [`${old.name} were first when the day started, and now ${ordinal(place)}.`, `${pts(gap)} behind the top, with the week still open.`],
          [`It was a long day for ${old.name}: from 1st to ${ordinal(place)}.`, `First place is ${pts(gap)} away. It is not over yet.`],
          [`${old.name} are ${ordinal(place)} now, and were 1st this morning.`, `${pts(gap)} behind the top so far. Chale, the table can move.`],
        ],
      })];
    },
  },
  {
    type: "last-man", theme: "left", when: ["live", "between"],
    find: (f) => {
      const top = topTwo(f);
      if (!top || top.first.left.length > 0 || top.second.left.length !== 1 || top.gap > 20) return [];
      const { first, second, gap } = top;
      const [last] = second.left;
      const player = full(last.player);
      const double = last.times > 1 ? " His points count twice, because he is captain." : "";
      return [draft({
        key: `${idOf(second)}-${last.player.id}`, score: 96, star: idOf(second), player: last.player.id, duel: sideDuel(first, second), figure: `${gap}`, unit: `${unitOf(gap)} between them`,
        say: [
          [`${player} is the last player who can put ${second.name} level with ${first.name}.`, `The gap is ${pts(gap)}.${double}`],
          [`${second.name} need ${pts(gap)} from ${player} to reach ${first.name}.`, `He is the only one left, so everything is on him.${double}`],
          [`${second.name} have one player left to catch ${first.name}: ${player}.`, `The gap is ${pts(gap)}.${double} No pressure.`],
          [`One player can still change first place: ${player}.`, `${second.name} need ${pts(gap)} to get level with ${first.name}.${double}`],
          [`${second.name} are ${pts(gap)} behind ${first.name}, with only ${player} left.`, `The last hope. The leaders have to watch.${double}`],
        ],
      })];
    },
  },
  {
    type: "captain-v-captain", theme: "captains", when: ["live", "between"],
    find: (f) => {
      const top = topTwo(f);
      if (!top || captainId(top.first) === captainId(top.second)) return [];
      const { first, second, gap } = top;
      if (![first, second].every((side) => f.hasToPlay(side.captain.player) && side.captain.times > 1)) return [];
      const [a, b] = [full(first.captain.player), full(second.captain.player)];
      return [draft({
        key: `${captainId(first)}-${captainId(second)}`, score: 90, players: [captainId(first), captainId(second)], star: idOf(first), duel: sideDuel(first, second),
        say: [
          [`Captain against captain for first place: ${a} or ${b}.`, `${first.name} are ${pts(gap)} ahead of ${second.name}, and both captains still have to play.`],
          [`${a} and ${b} can decide first place.`, `They are the captains of ${first.name} and ${second.name}. The gap is ${pts(gap)}.`],
          [`${pts(gap)} between first and second, and captains ${a} and ${b} still have to play.`, `${first.name} are in front of ${second.name}. Not final yet.`],
          [`The top two wait for their captains: ${a} and ${b}.`, `${first.name} are ${pts(gap)} ahead of ${second.name}. Double points on both sides.`],
          [`Two captains still to come at the top: ${a} and ${b}.`, `${first.name} lead ${second.name} by ${pts(gap)}. Charge your phone.`],
        ],
      })];
    },
  },
  {
    type: "only-theirs", theme: "race", when: ["live", "between"],
    find: (f) => {
      const top = topTwo(f);
      if (!top) return [];
      const { first, second, gap } = top;
      const theirs = onlyWith(second, first);
      // The leader has nobody that the other one does not have.
      if (theirs.length === 0 || theirs.length > 3 || onlyWith(first, second).length > 0 || first.left.length === 0) return [];
      const names = listNames(theirs.map((item) => full(item.player)));
      const one = theirs.length === 1;
      return [draft({
        key: `${idOf(second)}-${theirs.length}`, score: 84, star: idOf(second), players: theirs.map((item) => item.player.id), duel: sideDuel(first, second),
        say: [
          [`${second.name} still have ${names} to play, and ${first.name} do not.`, `The gap at the top is ${pts(gap)}. Not final yet.`],
          [`Only ${names} can bring ${second.name} closer to ${first.name}.`, `All the others still to play are in both teams. The gap is ${pts(gap)}.`],
          [`The difference at the top now: ${names}.`, `Only ${second.name} have ${one ? "him" : "them"}. ${first.name} are ${pts(gap)} ahead.`],
          [`${pts(gap)} behind ${first.name}, ${second.name} still have ${names}.`, `Nobody else can make a difference. The leaders hope for a quiet match.`],
          [`${first.name} lead by ${pts(gap)}, but only ${second.name} still have ${names}.`, `First place can depend on that. Not final yet.`],
        ],
      })];
    },
  },
  {
    type: "leader-waits", theme: "left", when: ["live", "between"],
    find: (f) => {
      const top = topTwo(f);
      if (!top || top.first.left.length > 0) return [];
      const { first } = top;
      const chasers = f.race.filter((side) => side !== first && side.left.length > 0 && first.points - side.points <= side.left.length * 6);
      if (chasers.length < 2) return [];
      const next = chasers[0];
      const gap = first.points - next.points;
      return [draft({
        key: `${idOf(first)}-${chasers.length}`, score: 82, star: idOf(first), duel: sideDuel(first, next), figure: `${chasers.length}`, unit: "teams still have players to come",
        say: [
          [`${first.name} are first, but have nobody left to play.`, `${chasers.length} teams close behind still do. ${next.name} are nearest, ${pts(gap)} away.`],
          [`${first.name} lead by ${pts(gap)}, and all 11 players are done.`, `They can only watch now. ${chasers.length} teams close behind still have players to come.`],
          [`The leaders are finished: ${first.name} have no players left.`, `${next.name} are ${pts(gap)} behind with ${playersLeft(next.left.length)}.`],
          [`${first.name} are at the top with all players done.`, `Now ${chasers.length} teams can still come closer. A long evening on the sofa.`],
          [`No more points from the pitch for ${first.name}, who are first.`, `${next.name} have ${playersLeft(next.left.length)} and are ${pts(gap)} behind.`],
        ],
      })];
    },
  },
  {
    type: "same-captain-top", theme: "captains", when: ["live", "between", "done"],
    find: (f) => {
      const top = f.race.slice(0, 3);
      if (f.race.length < 6 || !f.hasStarted || top.some((side) => captainId(side) !== captainId(top[0]) || side.captain.times < 2)) return [];
      // Only when that is not true for nearly everybody.
      const count = f.race.filter((side) => captainId(side) === captainId(top[0])).length;
      if (count > f.race.length * 0.6) return [];
      const player = full(top[0].captain.player);
      const names = listTeams(top.map((side) => side.name));
      return [draft({
        key: `${captainId(top[0])}-${top.map(idOf).sort((a, b) => a - b).join("-")}`, score: 70, player: captainId(top[0]),
        say: [
          [`The first three all have ${player} as captain.`, `${names}. So something else must decide it.`],
          [`${names} have the same captain: ${player}.`, "First, second and third so far. The other 10 players make the difference."],
          [`One captain for the whole top three: ${player}.`, `${names} all gave him the armband.`],
          [`${player} is captain in all three teams at the top.`, `${names}. Great minds, or the same group chat.`],
          [`The top three agree about the captain: ${player}.`, `${names}. ${count === 3 ? "Nobody else chose him." : `${count} teams chose him in total.`}`],
        ],
      })];
    },
  },
  {
    type: "pack-at-top", theme: "race", when: ["live", "between"],
    find: (f) => {
      const [first] = f.race;
      if (!first || !f.hasStarted || f.race.length < 6) return [];
      const pack = f.race.filter((side) => first.points - side.points <= 6);
      const last = pack[pack.length - 1];
      const gap = first.points - (last?.points ?? 0);
      if (pack.length < 4 || first.points < 15 || gap === 0) return [];
      return [draft({
        key: `${pack.length}-${idOf(first)}`, score: 70 + Math.min(14, pack.length * 2), star: idOf(first), figure: `${pack.length}`, unit: `teams within ${pts(gap)}`,
        say: [
          [`${pack.length} teams are within ${pts(gap)} at the top.`, `From ${first.name} to ${last.name}. One goal can turn it around.`],
          [`The top is very crowded: ${pack.length} teams, ${pts(gap)} apart.`, `${first.name} have ${first.points}, and ${last.name} have ${last.points}.`],
          [`${pack.length} teams are ${pts(gap)} or less from first place.`, `There ${gap === 1 ? "is" : "are"} only ${pts(gap)} from ${first.name} to ${last.name}.`],
          [`Nobody is safe at the top: ${pack.length} teams in ${pts(gap)}.`, `${first.name} are in front, for now.`],
          [`First place has a queue: ${pack.length} teams, ${pts(gap)} apart.`, `${first.name} stand in front. Everybody is pushing.`],
        ],
      })];
    },
  },
  {
    type: "captains-to-come", theme: "captains", when: ["live", "between"],
    find: (f) => {
      const waiting = f.race.filter((side) => side.captain.times > 1 && f.hasToPlay(side.captain.player));
      const n = waiting.length;
      if (n < 3 || n === f.race.length || !f.hasStarted) return [];
      const best = waiting[0];
      const rest = f.race.length - n;
      const place = ordinal(placeIn(f.race, best));
      return [draft({
        key: `${n}`, score: 60 + Math.min(16, n), star: idOf(best), figure: `${n}`, unit: "captains still to play",
        say: [
          [`${n} teams still wait for their captain.`, `The best of them are ${best.name}, in ${place} place so far.`],
          [`${n} captains have not played yet.`, `${best.name} are ${place} without the double points. That can change the table.`],
          [`Do not trust the table yet: ${n} captains still have to play.`, `One of them belongs to ${best.name}, now ${place}.`],
          [`Double points are still coming for ${n} teams.`, `The other ${rest === 1 ? "one has" : `${rest} have`} used their captain already.`],
          [`${n} of our captains have not started yet.`, `${best.name} are ${place}, and ${wordsFor(best.name).their} captain has not started.`],
        ],
      })];
    },
  },
  {
    type: "bench-coming", theme: "bench", when: ["live", "between", "done"],
    find: (f) => {
      const all = f.race
        .flatMap((side) => {
          const change = findComingIn(f, side);
          return change && change.in.player.points > 2 ? [{ side, ...change }] : [];
        })
        .sort((a, b) => b.in.player.points - a.in.player.points);
      if (all.length === 0) return [];
      const { side, out } = all[0];
      const comes = all[0].in.player;
      const points = comes.points;
      const place = placeIn(f.race, side);
      const next = 1 + f.race.filter((other) => other !== side && other.points > side.points + points).length;
      const move = next < place ? `From ${ordinal(place)} to ${ordinal(next)}, if nothing else changes.` : "FPL makes the change when the gameweek is over.";
      return [draft({
        key: `${idOf(side)}-${comes.id}`, score: 54 + Math.min(16, points) + (next < place && next === 1 ? 26 : next < place && next < 4 ? 16 : 0), star: idOf(side), player: comes.id, players: [comes.id, out.player.id], figure: `+${points}`, unit: `${unitOf(points)} from the bench`,
        say: [
          [`${full(comes)} should come in from the bench for ${side.name}.`, `${full(out.player)} did not play. ${move}`],
          [`${side.name} can still get ${pts(points)} from the bench.`, `${full(comes)} for ${full(out.player)}, who did not play. ${move}`],
          [`${pts(points)} are waiting on ${own(side.name)} bench.`, `${full(out.player)} did not play, so ${full(comes)} should come in. ${move}`],
          [`The bench can help ${side.name}: ${pts(points)} from ${full(comes)}.`, `${full(out.player)} did not play. ${move}`],
          [`${full(out.player)} did not play for ${side.name}, so ${full(comes)} should come in.`, `He has ${pts(points)} on the bench. ${move}`],
        ],
      })];
    },
  },
  {
    type: "my-bench-coming", theme: "my-bench", when: ["live", "between", "done"], mine: true,
    find: (f) => {
      const change = f.me && findComingIn(f, f.me);
      if (!f.me || !change || change.in.player.points < 1) return [];
      const comes = change.in.player;
      const out = change.out.player;
      const points = comes.points;
      const rule = "FPL makes the change when the gameweek is over.";
      return [draft({
        key: comes.id, score: 88, star: idOf(f.me), players: [comes.id, out.id], figure: `+${points}`, unit: `${unitOf(points)} from your bench`,
        say: [
          [`${full(comes)} should come in from your bench with ${pts(points)}.`, `${full(out)} did not play. ${rule}`],
          [`You can still get ${pts(points)} from the bench.`, `${full(comes)} for ${full(out)}, who did not play. ${rule}`],
          [`Your bench should bring you ${pts(points)}: ${full(comes)}.`, `Help is coming, because ${full(out)} did not play. ${rule}`],
          [`${full(out)} did not play, but you have ${full(comes)}.`, `He is next on the bench, with ${pts(points)}. ${rule}`],
          [`Good news from your bench: ${pts(points)} on the way.`, `${full(comes)} for ${full(out)}. ${rule}`],
        ],
      })];
    },
  },
  {
    type: "my-passed", theme: "my-day", when: ["live", "between"], mine: true,
    find: (f) => {
      const { me } = f;
      const before = placesBeforeToday(f);
      if (!me || !before || !f.today) return [];
      const wasAhead = (side: Side) => before.get(idOf(side))! < before.get(idOf(me))!;
      const day = dayWord(f.today, f);
      const others = f.everyone.filter((side) => side !== me);
      const gone = others.filter((side) => side.points > me.points && before.get(idOf(side))! > before.get(idOf(me))!);
      const caught = others.filter((side) => side.points < me.points && wasAhead(side));
      const isUp = caught.length >= gone.length;
      const list = isUp ? caught : gone;
      if (list.length === 0 || list.length === others.length) return [];
      // The closest one, because that place can still change back.
      const near = [...list].sort((a, b) => Math.abs(a.points - me.points) - Math.abs(b.points - me.points))[0];
      const gap = Math.abs(near.points - me.points);
      const n = list.length;
      const teams = n === 1 ? "1 team" : `${n} teams`;
      return [draft({
        key: `${isUp}-${n}-${idOf(near)}`, score: 78 + Math.min(10, n), star: idOf(near), duel: sideDuel(me, near), figure: `${n}`, unit: `${n === 1 ? "team" : "teams"} ${isUp ? "passed" : "went past"} ${day}`,
        say: isUp
          ? [
              [`You passed ${near.name} ${day}.`, n === 1 ? `${pts(gap)} between you now. Not final yet.` : `And ${n - 1 === 1 ? "one more team" : `${n - 1} more teams`}. Not final yet.`],
              [`You are ${pts(gap)} ahead of ${near.name} now.`, `That was not so when the day started.`],
              [`You went past ${teams} ${day}.`, `${near.name} are the closest, ${pts(gap)} behind you.`],
              [`${near.name} were ahead of you, but not any more.`, `The gap is ${pts(gap)} so far. Wave politely.`],
              [`You left ${teams} behind you ${day}.`, `${near.name} have to look up now, ${pts(gap)} below you. The week is still open.`],
            ]
          : [
              [`${near.name} went past you ${day}.`, n === 1 ? `${pts(gap)} between you now. Not final yet.` : `And ${n - 1 === 1 ? "one more team" : `${n - 1} more teams`}. Not final yet.`],
              [`${near.name} are ${pts(gap)} ahead of you now.`, `That was not so when the day started.`],
              [`${teams} went past you ${day}.`, `${near.name} are the closest, ${pts(gap)} ahead of you.`],
              [`You were ahead of ${near.name}, but not any more.`, `The gap is ${pts(gap)}, and there is still time.`],
              [`You are behind ${teams} that you led this morning.`, `${near.name} are the closest, ${pts(gap)} away. The week is still open.`],
            ],
      })];
    },
  },
  {
    type: "my-next-day", theme: "my-left", when: ["between", "locked"], mine: true,
    find: (f) => {
      const { me } = f;
      const coming = f.live.matches.filter((match) => match.state === "waiting" && match.kickoffTime).map((match) => match.kickoffTime!.slice(0, 10)).sort();
      if (!me || coming.length === 0) return [];
      const day = coming[0];
      const word = dayWord(day, f);
      const playsThen = (item: Owned) => f.live.matches.some((match) => match.state === "waiting" && match.kickoffTime?.startsWith(day) && [match.home, match.away].includes(item.player.club));
      const mine = me.squad.filter((item) => item.plays && playsThen(item));
      const n = mine.length;
      if (n < 3) return [];
      // How many the others have on that day.
      const more = f.everyone.filter((side) => side !== me && side.squad.filter((item) => item.plays && playsThen(item)).length > n).length;
      const others = more === 0 ? "Nobody has more." : more === 1 ? "Only one team has more." : `${more} teams have more.`;
      const captain = mine.find((item) => item.times > 1);
      const armband = captain ? ` ${full(captain.player)} is your captain.` : " Your captain is not one of them.";
      return [draft({
        key: day, score: 64 + n, star: idOf(me), players: mine.map((item) => item.player.id), figure: `${n}`, unit: `of your 11 play ${word}`,
        say: [
          [`${n} of your players play ${word}.`, `${others}${armband}`],
          [`You have ${n} players on the pitch ${word}.`, `${others}${armband} Clear your diary.`],
          [`A big day for you ${word}: ${n} players.`, `${others}${armband}`],
          [`${n} of your 11 play ${word}.`, `${others}${armband} Plan the food early.`],
          [`Your phone will be busy ${word}: ${n} of your players play.`, `${others}${armband}`],
        ],
      })];
    },
  },
];
