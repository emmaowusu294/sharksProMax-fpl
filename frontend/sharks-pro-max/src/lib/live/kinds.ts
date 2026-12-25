import { listNames, listTeams, ordinal, pointsDuel, pts, unitOf, type Duel } from "../stories/week";
import { isMe, own, wordsFor } from "../stories/you";
import type { LivePhase, LivePlayer } from "../types";
import { dayOf, placeIn, placesBeforeToday, type LiveFacts, type Owned, type Side } from "./facts";

// How a story looks in the feed. The mix keeps it from being a list of
// identical cards.
export type Look = "number" | "versus" | "player" | "line";

export interface Draft {
  // Together with the type this names the story. A second goal makes a new one.
  key: string | number;
  // How big it is, from 0 to 100.
  score: number;
  look: Look;
  // The small line above, such as a match or a day.
  label?: string;
  figure?: string;
  // What that number counts, like "of 20 teams". Never a number alone.
  unit?: string;
  // Two teams with a number each, for a "versus" story.
  sides?: { name: string; person?: string; value: number; unit: string }[];
  // The two teams of a story about two teams, for the flyers.
  duel?: Duel;
  // Whose score opens when you tap it.
  star?: number;
  // The player it is about. One player gets one story in the league part.
  player?: number;
  // When it is about more than one player, or when "player" would be too strict.
  players?: number[];
  // Headline and detail, in several wordings. The headline says what happened in
  // plain words, and a joke goes in the detail. A player gets the club at the
  // first mention: full(player). Teams are plural: "Red City are", "Red City have".
  say: [string, string][];
}

export interface LiveKind {
  type: string;
  // At most two stories of one theme.
  theme: string;
  when: LivePhase[];
  // true: about the person who picked "This is me".
  mine?: boolean;
  find: (facts: LiveFacts) => Draft[];
}

const PLAYING: LivePhase[] = ["live", "between", "done"];
const OPEN: LivePhase[] = ["locked", "live", "between"];
const QUIET: LivePhase[] = ["after", "before"];

const sum = (list: number[]) => list.reduce((total, value) => total + value, 0);

// "One of us has", "7 of us have", "All of us have"
function ofUs(count: number, facts: LiveFacts, one = "has", many = "have"): string {
  if (count === 1) return `One of us ${one}`;
  return `${count === facts.everyone.length ? "All" : count} of us ${many}`;
}

const teams = (count: number) => (count === 1 ? "1 team" : `${count} teams`);
const players = (count: number) => (count === 1 ? "1 player" : `${count} players`);
// "3 players left", "no players left"
export const playersLeft = (count: number) => (count === 0 ? "no players left" : `${players(count)} left`);
// Two teams in one sentence. The same number is said only once.
const leftOfTwo = (one: string, a: number, other: string, b: number) =>
  a === b
    ? a === 0 ? "Neither team has a player left." : `Both have ${playersLeft(a)}.`
    : `${one} have ${playersLeft(a)}, and ${other} have ${b === 0 ? "none" : b}.`;
const leftUnit = (count: number) => (count === 1 ? "player left" : "players left");
// "De Cuyper (Brighton)": so everybody knows who that is.
export const full = (player: LivePlayer) => `${player.name} (${player.club})`;
const times = (count: number, one: string) =>
  count === 1 ? `${one[0] === "a" ? "an" : "a"} ${one}` : `${count} ${one}s`;

export function dayWord(day: string, facts: LiveFacts): string {
  const today = new Date(facts.now).toISOString().slice(0, 10);
  if (day === today) return "today";
  return `on ${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}`;
}

// The match of a player, with the score. For example "Spurs 1–4 Leeds".
function matchLabel(player: LivePlayer, facts: LiveFacts): string | undefined {
  const match = facts.lastMatch(player);
  if (!match || match.homeScore === null || match.awayScore === null) return undefined;
  const isOn = match.state === "playing" ? "Playing now: " : "";
  return `${isOn}${match.home} ${match.homeScore}\u2013${match.awayScore} ${match.away}`;
}

// News from a match that is on is bigger than news from two days ago.
function freshness(player: LivePlayer, facts: LiveFacts): number {
  const match = facts.lastMatch(player);
  if (!match) return 0;
  if (match.state === "playing") return 15;
  return dayOf(match.kickoffTime ?? "") === facts.today ? 5 : -8;
}

// Each player that somebody has, with the people who have them on the pitch.
function eachPlayer(facts: LiveFacts) {
  return facts.live.players.map((player) => {
    const owners = facts.ownersOf(player.id);
    const active = owners.filter(({ owned }) => owned.plays);
    return { player, owners, active, captains: active.filter(({ owned }) => owned.times > 1) };
  });
}

// "14 of us have Haaland in the starting team, 9 as captain." So not on the bench.
function tellOwners(name: string, active: number, captains: number, facts: LiveFacts): string {
  const armband = captains === 0 ? "" : captains < active ? `, ${captains} as captain` : active === 1 ? ", as captain" : ", all as captain";
  return `${ofUs(active, facts)} ${name} in the starting team${armband}.`;
}

export const topTwo = (facts: LiveFacts) => {
  const [first, second, third] = facts.race;
  return first && second && first.points > second.points && second.points > (third?.points ?? -99)
    ? { first, second, gap: first.points - second.points }
    : null;
};

export const sideDuel = (...sides: Side[]) => pointsDuel(sides.map((side) => [side.entry.entryId, side.points]));

const CHIPS: Record<string, string> = {
  "3xc": "Triple Captain",
  bboost: "Bench Boost",
  wildcard: "Wildcard",
  freehit: "Free Hit",
};

// ------------------------------------------------------------- The race

const RACE: LiveKind[] = [
  {
    type: "players-left", theme: "left", when: ["live", "between"],
    find: (f) => {
      const top = topTwo(f);
      if (!top) return [];
      const { first, second } = top;
      const [a, b] = [first.left.length, second.left.length];
      if (a + b === 0) return [];
      return [{
        duel: [{ entryId: first.entry.entryId, value: a, unit: leftUnit(a) }, { entryId: second.entry.entryId, value: b, unit: leftUnit(b) }], key: "top", score: a === b ? 50 : 62 + Math.min(10, Math.abs(a - b) * 2), look: "versus",
        label: "Players still to come",
        sides: [{ name: first.name, person: first.entry.managerName, value: a, unit: leftUnit(a) }, { name: second.name, person: second.entry.managerName, value: b, unit: leftUnit(b) }],
        say: a === b
          ? [
              [`${first.name} are ahead of ${second.name} for now.`, `Both have ${playersLeft(a)}. First place is not decided yet.`],
              ["First place is not decided yet.", `${first.name} are first, and ${second.name} are second. Both have ${playersLeft(a)}.`],
              ["The race for first place is still open.", `Both have ${playersLeft(a)}. ${first.name} are ahead of ${second.name}.`],
              ["The top two can both still get points.", `Both have ${playersLeft(a)}. ${first.name} are first for now, and ${second.name} are second.`],
            ]
          : [
              [`${a > b ? first.name : second.name} have more players left than ${a > b ? second.name : first.name}.`, `${Math.max(a, b)} against ${Math.min(a, b)}, in the race for first place.`],
              [`${first.name} are first, with ${playersLeft(a)}.`, `${second.name} are second, with ${playersLeft(b)}.`],
              ["First place is not decided yet.", `${first.name} are first and have ${playersLeft(a)}. ${second.name} have ${playersLeft(b)}.`],
              [`${first.name} have ${playersLeft(a)}, and ${second.name} have ${playersLeft(b)}.`, "That is first place against second. Count the players, not only the points."],
            ],
      }];
    },
  },
  {
    type: "chaser-needs", theme: "race", when: ["between", "live"],
    find: (f) => {
      const top = topTwo(f);
      if (!top || top.second.left.length === 0 || top.gap > 30) return [];
      const { first, second, gap } = top;
      const w = wordsFor(second.name);
      const next = second.left.slice().sort((a, b) => b.times - a.times)[0];
      const captain = next.times > 1 ? ` ${w.Their} captain, ${full(next.player)}, is still to come.` : "";
      const left = second.left.length;
      const leaders = isMe(first.name) ? first.name : "the leaders";
      return [{
        duel: sideDuel(first, second), key: "top", score: f.live.phase === "between" ? 70 : 56, look: "number", label: "The race for first place", figure: `${gap + 1}`, unit: "more points needed", star: second.entry.entryId,
        say: [
          [`${second.name} can still pass ${first.name}.`, `${w.They} need ${gap + 1} more than ${leaders} get from here, and have ${playersLeft(left)}.${captain}`],
          [`${second.name} are ${pts(gap)} behind ${first.name}, with ${playersLeft(left)}.`, `To take first place, ${w.they} need ${gap + 1} more than ${leaders} get from here.`],
          [`${second.name} need ${gap + 1} more than ${first.name} to take first place.`, `${w.They} still have ${players(left)} to play.${captain}`],
          ["First place is not decided yet.", `${first.name} are ${pts(gap)} ahead of ${second.name}, who still have ${players(left)} to play.${captain}`],
        ],
      }];
    },
  },
  {
    type: "best-outside", theme: "race", when: ["live", "between", "done"],
    find: (f) => {
      const [best] = f.everyone;
      const leader = f.race[0];
      return f.live.board.hasEntries && best && leader && !best.entry.isIn && best.points > leader.points
        ? [{
            key: best.entry.entryId, score: 52, look: "line", star: best.entry.entryId,
            say: [
              [`${best.name} have the most points, but are not in this week's entries.`, `${pts(best.points)} so far.`],
              ["The highest score so far is not in this week's entries.", `${best.name} have ${pts(best.points)}.`],
              [`${best.name} have ${pts(best.points)}, but no entry this week.`, "That is more than anyone who is in, so far."],
              [`${best.name} are ahead of everyone, but have no entry this week.`, `${pts(best.points)} so far. Next time, chale.`],
            ],
          }]
        : [];
    },
  },
  {
    type: "mover", theme: "movement", when: ["live", "between"],
    find: (f) => {
      const before = placesBeforeToday(f);
      if (!before || !f.today) return [];
      const [best] = f.everyone
        .map((side) => ({ side, from: before.get(side.entry.entryId)!, to: placeIn(f.everyone, side) }))
        .sort((a, b) => b.from - b.to - (a.from - a.to));
      const up = best.from - best.to;
      if (up < 4) return [];
      const day = dayWord(f.today, f);
      const gained = best.side.points - best.side.team.pointsBeforeToday!;
      return [{
        key: `${best.side.entry.entryId}-${f.today}`, score: 58 + Math.min(20, up * 2), look: "number", figure: `+${up}`, unit: "places up", star: best.side.entry.entryId,
        label: "Among everyone",
        say: [
          [`${best.side.name} moved up ${up} places ${day}.`, `From ${ordinal(best.from)} to ${ordinal(best.to)} among all of us, with ${pts(gained)}.`],
          [`The biggest climb ${day}: ${best.side.name}.`, `Up ${up} places, from ${ordinal(best.from)} to ${ordinal(best.to)} among all of us.`],
          [`${best.side.name} went from ${ordinal(best.from)} to ${ordinal(best.to)} among all of us ${day}.`, `${pts(gained)} did it. Somebody took the lift.`],
          [`${pts(gained)} ${day} for ${best.side.name}, and ${up} places up.`, `From ${ordinal(best.from)} to ${ordinal(best.to)} among all of us.`],
        ],
      }];
    },
  },
  {
    type: "best-day", theme: "movement", when: ["live", "between", "done"],
    find: (f) => {
      if (!f.today || !placesBeforeToday(f)) return [];
      const gains = f.everyone
        .map((side) => ({ side, gained: side.points - side.team.pointsBeforeToday! }))
        .sort((a, b) => b.gained - a.gained);
      const [best, next] = gains;
      if (!next || best.gained <= next.gained || best.gained < 15) return [];
      const day = dayWord(f.today, f);
      return [{
        key: `${best.side.entry.entryId}-${f.today}`, score: 50 + Math.min(20, best.gained - next.gained), look: "number", figure: `+${best.gained}`, unit: `points ${day}`, star: best.side.entry.entryId,
        say: [
          [`${best.side.name} got the most points ${day}: ${best.gained}.`, `The next best was ${next.gained}.`],
          [`The best score ${day}: ${pts(best.gained)} for ${best.side.name}.`, `The next best was ${next.gained}.`],
          [`${best.side.name} scored ${pts(best.gained)} ${day}, more than anyone.`, `${wordsFor(best.side.name).They} ate well. The next best was ${next.gained}.`],
          [`Nobody got more points ${day} than ${best.side.name}.`, `${pts(best.gained)} from one day of matches.`],
        ],
      }];
    },
  },
];

// ------------------------------------------------- What players are doing

const ON_THE_PITCH: LiveKind[] = [
  {
    type: "goals", theme: "goals", when: PLAYING,
    find: (f) =>
      eachPlayer(f).flatMap(({ player, active, captains }) => {
        const goals = f.count(player, "goals_scored");
        const assists = f.count(player, "assists");
        if (goals === 0 || active.length === 0) return [];
        const also = assists > 0 ? ` and ${times(assists, "assist")}` : "";
        const did = `${times(goals, "goal")}${also}`;
        const owners = tellOwners(player.name, active.length, captains.length, f);
        return [{
          key: `${player.id}-${goals}-${assists}`, player: player.id, look: "player" as const, figure: `${player.points}`, unit: unitOf(player.points), label: matchLabel(player, f),
          score: 40 + goals * 9 + assists * 4 + Math.min(14, active.length) + Math.min(8, captains.length) + freshness(player, f),
          say: [
            [`${full(player)} has ${did}.`, owners],
            [`${did[0].toUpperCase()}${did.slice(1)} for ${full(player)}.`, `${pts(player.points)} so far. ${owners}`],
            [`${full(player)} scored ${times(goals, "goal")}${assists > 0 ? ` and made ${times(assists, "assist")}` : ""}.`, owners],
            [`${full(player)}: ${did}.`, `That is ${pts(player.points)}. ${owners}`],
          ] as [string, string][],
        }];
      }),
  },
  {
    type: "assists", theme: "goals", when: PLAYING,
    find: (f) =>
      eachPlayer(f).flatMap(({ player, active, captains }) => {
        const assists = f.count(player, "assists");
        if (assists < 2 || f.count(player, "goals_scored") > 0 || active.length === 0) return [];
        const owners = tellOwners(player.name, active.length, captains.length, f);
        return [{
          key: `${player.id}-${assists}`, player: player.id, look: "player" as const, figure: `${player.points}`, unit: unitOf(player.points), label: matchLabel(player, f),
          score: 46 + assists * 4 + Math.min(12, active.length) + freshness(player, f),
          say: [
            [`${full(player)} has ${assists} assists.`, owners],
            [`${assists} assists for ${full(player)}.`, `${pts(player.points)} so far. ${owners}`],
            [`${full(player)} has set up ${assists} goals.`, owners],
            [`${full(player)} made ${assists} assists.`, `He cooked, others ate. ${owners}`],
          ] as [string, string][],
        }];
      }),
  },
  {
    type: "clean-sheet", theme: "defence", when: PLAYING,
    find: (f) => {
      const clubs = new Map<string, { player: LivePlayer; sides: Set<number>; count: number }>();
      for (const { player, active } of eachPlayer(f)) {
        // Only when the match is over. Before that one goal takes it away.
        if (player.role > 2 || !f.isDone(player) || f.count(player, "clean_sheets") === 0) continue;
        const club = clubs.get(player.club) ?? { player, sides: new Set(), count: 0 };
        active.forEach(({ side }) => club.sides.add(side.entry.entryId));
        club.count += active.length;
        clubs.set(player.club, club);
      }
      return Array.from(clubs, ([club, { player, sides, count }]) => ({ club, player, owners: sides.size, count }))
        .filter(({ owners }) => owners >= 4)
        .map(({ club, player, owners }) => {
          const defence = `${ofUs(owners, f)} a goalkeeper or defender from ${club} in the starting team.`;
          return {
          key: club, look: "line" as const, label: matchLabel(player, f), score: 44 + Math.min(16, owners) + freshness(player, f),
          say: [
            [`${club} kept a clean sheet.`, `No goals against. ${defence}`],
            [`Nobody scored against ${club}.`, defence],
            [`A clean sheet for ${club}.`, `The gate stayed locked. ${defence}`],
            [`${club} did not let in a goal.`, defence],
          ] as [string, string][],
          };
        });
    },
  },
  {
    type: "red-card", theme: "cards", when: PLAYING,
    find: (f) =>
      eachPlayer(f).flatMap(({ player, active, captains }) => {
        if (f.count(player, "red_cards") === 0 || active.length === 0) return [];
        const owners = tellOwners(player.name, active.length, captains.length, f);
        return [{
          key: player.id, player: player.id, look: "line" as const, label: matchLabel(player, f), score: 58 + Math.min(14, active.length) + freshness(player, f),
          say: [
            [`Red card for ${full(player)}.`, owners],
            [`${full(player)} was sent off.`, `${pts(player.points)} so far. ${owners}`],
            [`${full(player)} got a red card.`, `First in the shower. ${owners}`],
            [`A red card for ${full(player)}.`, `${pts(player.points)} so far. ${owners}`],
          ] as [string, string][],
        }];
      }),
  },
  {
    type: "penalty", theme: "cards", when: PLAYING,
    find: (f) =>
      eachPlayer(f).flatMap(({ player, active, captains }) => {
        const saved = f.count(player, "penalties_saved");
        const missed = f.count(player, "penalties_missed");
        if (saved + missed === 0 || active.length === 0) return [];
        const owners = tellOwners(player.name, active.length, captains.length, f);
        return [{
          key: `${player.id}-${saved}-${missed}`, player: player.id, look: "line" as const, label: matchLabel(player, f), score: 60 + Math.min(12, active.length) + freshness(player, f),
          say: (saved > 0
            ? [
                [`${full(player)} saved a penalty.`, owners],
                [`Penalty saved by ${full(player)}!`, owners],
                [`${full(player)} stopped a penalty.`, `A big save, and ${pts(player.points)} so far. ${owners}`],
                [`A penalty save for ${full(player)}.`, `Strong hands. ${owners}`],
              ]
            : [
                [`${full(player)} missed a penalty.`, owners],
                [`A missed penalty for ${full(player)}.`, `${pts(player.points)} so far. ${owners}`],
                [`${full(player)} took a penalty and missed.`, owners],
                [`Penalty missed by ${full(player)}.`, `Hold your phone tight. ${owners}`],
              ]) as [string, string][],
        }];
      }),
  },
  {
    type: "saves", theme: "defence", when: PLAYING,
    find: (f) =>
      eachPlayer(f).flatMap(({ player, active, captains }) => {
        const saves = f.count(player, "saves");
        if (saves < 6 || active.length === 0 || f.count(player, "penalties_saved") > 0) return [];
        const owners = tellOwners(player.name, active.length, captains.length, f);
        return [{
          key: `${player.id}-${saves}`, player: player.id, look: "player" as const, figure: `${saves}`, unit: "saves", label: matchLabel(player, f), score: 42 + saves + Math.min(10, active.length) + freshness(player, f),
          say: [
            [`${full(player)} made ${saves} saves.`, owners],
            [`${saves} saves for ${full(player)}.`, owners],
            [`${full(player)} has stopped ${saves} shots.`, owners],
            [`A busy goalkeeper: ${full(player)} made ${saves} saves.`, `No lunch break. ${owners}`],
          ] as [string, string][],
        }];
      }),
  },
  {
    type: "popular-blank", theme: "quiet", when: PLAYING,
    find: (f) => {
      const [most] = eachPlayer(f)
        .filter(({ player, active }) =>
          f.isDone(player) && player.points <= 2 && active.length >= 8 && active.length >= f.everyone.length / 3)
        .sort((a, b) => b.active.length - a.active.length);
      if (!most) return [];
      const { player, active, captains } = most;
      const owners = tellOwners(player.name, active.length, captains.length, f);
      return [{
        key: player.id, player: player.id, look: "line", label: matchLabel(player, f), score: 46 + Math.min(14, active.length / 2) + freshness(player, f),
        say: [
          [`Only ${pts(player.points)} from ${full(player)}.`, owners],
          [`${full(player)} got only ${pts(player.points)}.`, `${owners} We move.`],
          [`A quiet match for ${full(player)}: ${pts(player.points)}.`, owners],
          [`${full(player)} did not bring many points.`, `${pts(player.points)}. ${owners} Dumsor.`],
        ],
      }];
    },
  },
];

// ------------------------------------------- Captains, chips and choices

const CHOICES: LiveKind[] = [
  {
    type: "captain-choices", theme: "captains", when: ["locked"],
    find: (f) => {
      const counts = countCaptains(f);
      const [first, second] = counts;
      if (!first || first.count < 2) return [];
      const rest = f.everyone.length - first.count;
      return [{
        key: first.player.id, player: first.player.id, look: "number", figure: `${first.count}`, unit: `of ${f.everyone.length} teams`, score: 82, label: "Captain choices",
        say: [
          [`${first.count} of us made ${full(first.player)} captain.`, second ? `${full(second.player)} is next with ${second.count}.` : "Nobody chose anyone else."],
          [`${full(first.player)} is captain in ${first.count} of our ${f.everyone.length} teams.`, rest > 0 ? `${rest === 1 ? "One of us" : `${rest} of us`} chose someone else.` : "Everybody agreed."],
          [`Our favourite captain is ${full(first.player)}.`, `${first.count} of ${f.everyone.length} teams chose him. Together we have ${counts.length === 1 ? "one captain" : `${counts.length} different captains`}.`],
          [`Most popular captain: ${full(first.player)}.`, `${first.count} of ${f.everyone.length} teams chose him.${second ? ` ${full(second.player)} has ${second.count}.` : ""}`],
        ],
      }];
    },
  },
  {
    type: "lone-captain", theme: "unique", when: ["locked"],
    find: (f) => {
      if (isTiny(f)) return [];
      const lone = f.everyone.find((side) => countCaptains(f).find((item) => item.player.id === side.captain.player.id)!.count === 1);
      if (!lone) return [];
      const captain = lone.captain.player;
      return [{
        key: lone.entry.entryId, look: "line", score: 66, star: lone.entry.entryId, player: captain.id,
        say: [
          [`Only ${lone.name} made ${full(captain)} captain.`, "The rest of us chose someone else."],
          [`${lone.name} have a captain that nobody else chose: ${full(captain)}.`, "Brave. Let us see."],
          [`${lone.name} are alone with ${full(captain)} as captain.`, "If it works, the rest of us will hear about it."],
          [`One of us made ${full(captain)} captain: ${lone.name}.`, "Nobody else did."],
        ],
      }];
    },
  },
  {
    type: "best-captain", theme: "captains", when: PLAYING,
    find: (f) => {
      const counts = countCaptains(f).filter(({ player }) => player.matches.length > 0 && f.lastMatch(player));
      const [best] = counts.slice().sort((a, b) => b.player.points - a.player.points);
      if (!best || best.player.points < 6) return [];
      const names = f.everyone.filter((side) => side.captain.player.id === best.player.id).map((side) => side.name);
      const who = names.length <= 3 ? listTeams(names) : teams(names.length);
      return [{
        key: `${best.player.id}`, player: best.player.id, look: "number", figure: `${best.player.points * 2}`, unit: "points as captain", label: "Captains so far",
        score: 50 + Math.min(20, best.player.points) + (names.length <= 3 ? 6 : 0),
        say: [
          [`The best captain so far: ${full(best.player)}.`, `${best.player.points} points, counted twice, for ${who}.`],
          [`${full(best.player)} has ${best.player.points * 2} points as captain.`, `No other captain has more so far. ${who} chose him.`],
          [`${who} chose the best captain so far.`, `${full(best.player)} has ${best.player.points} points, and a captain counts twice.`],
          [`No captain has more points than ${full(best.player)}.`, `${best.player.points} points, counted twice. ${who} chose him.`],
        ],
      }];
    },
  },
  {
    type: "quiet-captain", theme: "captains", when: PLAYING,
    find: (f) => {
      const [worst] = countCaptains(f)
        .filter(({ player, count }) => count >= 3 && f.isDone(player) && player.points <= 3 && player.points >= 0)
        .sort((a, b) => b.count - a.count);
      return worst
        ? [{
            key: worst.player.id, player: worst.player.id, look: "line", label: matchLabel(worst.player, f), score: 52 + Math.min(16, worst.count),
            say: [
              [`Only ${pts(worst.player.points)} from captain ${full(worst.player)}.`, `Counted twice, that is ${worst.player.points * 2} for ${worst.count} of us.`],
              [`A quiet match for captain ${full(worst.player)}.`, `${worst.count} of us got only ${pts(worst.player.points * 2)} from him.`],
              [`${worst.count} of us chose captain ${full(worst.player)}, who got ${pts(worst.player.points)}.`, `Counted twice, that is ${worst.player.points * 2}. We move.`],
              [`Captain ${full(worst.player)} got only ${pts(worst.player.points)}.`, `${worst.count} of us chose him. Counted twice, and the bowl is still not full.`],
            ],
          }]
        : [];
    },
  },
  {
    type: "chips", theme: "chips", when: OPEN,
    find: (f) => {
      const groups = Object.keys(CHIPS)
        .map((chip) => ({ chip: CHIPS[chip], sides: f.everyone.filter((side) => side.team.chip === chip) }))
        .filter((group) => group.sides.length > 0)
        .sort((a, b) => b.sides.length - a.sides.length);
      const total = sum(groups.map((group) => group.sides.length));
      if (total === 0) return [];
      const list = listNames(groups.map((group) => `${group.sides.length} ${group.chip}${group.sides.length === 1 ? "" : "s"}`));
      const [first] = groups;
      const who = first.sides.length <= 3 ? listTeams(first.sides.map((side) => side.name)) : teams(first.sides.length);
      return [{
        key: "all", look: "number", figure: `${total}`, unit: total === 1 ? "chip played" : "chips played", label: "Chips this gameweek", score: f.live.phase === "locked" ? 64 + Math.min(12, total * 2) : 45,
        say: [
          [`${total === 1 ? "One of us" : `${total} of us`} played a chip this week.`, `${list}.`],
          [`${who} played the ${first.chip}.`, `Chips from all of us this week: ${total}.`],
          [`Chips played this week: ${total}.`, `${list}. Plantain chips not included.`],
          [`Together we played ${total === 1 ? "1 chip" : `${total} chips`} this week.`, `${list}.`],
        ],
      }];
    },
  },
  {
    type: "only-one", theme: "unique", when: ["locked", "live", "between", "done"],
    find: (f) => {
      if (isTiny(f)) return [];
      const lone = eachPlayer(f)
        .filter(({ owners, active }) => owners.length === 1 && active.length === 1)
        .sort((a, b) => b.player.points - a.player.points);
      const isLocked = f.live.phase === "locked";
      // Before the first match nobody has points, so we take the player of
      // whoever is highest in the season.
      const best = isLocked
        ? lone.sort((a, b) => seasonPlace(f, a.active[0].side) - seasonPlace(f, b.active[0].side))[0]
        : lone.find(({ player }) => player.points >= 7);
      if (!best) return [];
      const { player } = best;
      const { side, owned } = best.active[0];
      // A captain counts twice, also on the pitch of this team.
      const worth = player.points * owned.times;
      const got = `${pts(worth)}${owned.times > 1 ? " as captain" : ""}`;
      return [{
        key: `${player.id}-${isLocked}`, player: player.id, look: "player", figure: isLocked ? undefined : `${worth}`, unit: isLocked ? undefined : unitOf(worth), star: side.entry.entryId, label: isLocked ? player.club : matchLabel(player, f),
        score: isLocked ? 62 : 48 + Math.min(20, player.points) + freshness(player, f),
        say: isLocked
          ? [
              [`Only ${side.name} have ${full(player)}.`, "Nobody else in the group does."],
              [`${full(player)} is in one team only: ${own(side.name)}.`, `The other ${f.everyone.length - 1} of us will be watching.`],
              [`${side.name} are alone with ${full(player)}.`, "If he does well, only one of us will dance."],
              [`One of us has ${full(player)}: ${side.name}.`, "Nobody else picked him."],
            ]
          : [
              [`Only ${side.name} have ${full(player)}.`, `${got} so far, and nobody else gets them.`],
              [`${full(player)} has ${got}, and only ${side.name} have him.`, "No other team in the group does."],
              [`${full(player)} brought ${side.name} ${got}.`, "Nobody else has him. Secret recipe."],
              [`${side.name} are alone with ${full(player)}.`, `${got} so far. Nobody else picked him.`],
            ],
      }];
    },
  },
  {
    type: "top-two-teams", theme: "race", when: OPEN,
    find: (f) => {
      // After the deadline: the top two of the season. Later: of this week.
      const isLocked = f.live.phase === "locked";
      const pair = isLocked
        ? f.season.slice(0, 2).map((row) => f.side(row.entryId))
        : [topTwo(f)?.first, topTwo(f)?.second];
      const [one, two] = pair;
      if (!one || !two) return [];
      const only = (side: Side, other: Side) =>
        side.squad.filter((item) => item.plays && !other.squad.some((x) => x.plays && x.player.id === item.player.id));
      const [a, b] = [only(one, two), only(two, one)];
      const same = 11 - a.length;
      if (a.length === 0) return [];
      const some = (list: Owned[]) => listNames(list.sort((x, y) => y.times - x.times || y.player.points - x.player.points).slice(0, 2).map((x) => full(x.player)));
      const both = listTeams([one.name, two.name]);
      const what = `${wordsFor(both).They} are first and second ${isLocked ? "in the season" : "so far"}`;
      const different = a.length === 1 ? "1 different player" : `${a.length} different players`;
      return [{
        duel: isLocked ? pointsDuel(f.season.slice(0, 2).map((row) => [row.entryId, row.points]), "season ") : sideDuel(one, two), key: `${one.entry.entryId}-${two.entry.entryId}-${isLocked}`, look: "number", figure: `${same}`, unit: "of 11 players the same", label: "The top two teams", score: isLocked ? 70 : 48,
        say: [
          [`${both} have ${same === 0 ? "no players" : players(same)} in common.`, `${what}. ${one.name} have ${some(a)}. ${two.name} have ${some(b)}.`],
          [`${both} have ${different}.`, `${what}. ${one.name} have ${some(a)}. ${two.name} have ${some(b)}.`],
          [`${one.name} against ${two.name}: ${different}.`, `${what}. ${one.name} have ${some(a)}, and ${two.name} have ${some(b)}.`],
          [`First and second ${isLocked ? "in the season" : "so far"} have ${different}.`, `${one.name} have ${some(a)}. ${two.name} have ${some(b)}.`],
        ],
      }];
    },
  },
  {
    type: "bench", theme: "bench", when: PLAYING,
    find: (f) => {
      const benches = f.everyone.filter((side) => side.team.chip !== "bboost").sort((a, b) => b.benchPoints - a.benchPoints);
      const [most] = benches;
      if (!most || most.benchPoints < 10) return [];
      const best = most.squad.filter((item) => !item.plays).sort((a, b) => b.player.points - a.player.points)[0];
      const share = best.player.points === most.benchPoints ? "all" : best.player.points;
      return [{
        key: most.entry.entryId, players: [best.player.id], look: "number", figure: `${most.benchPoints}`, unit: "points on the bench", star: most.entry.entryId, label: "On the bench", score: 46 + Math.min(18, most.benchPoints),
        say: [
          [`${most.name} have ${most.benchPoints} points on the bench.`, `${full(best.player)} has ${share} of them. They only count if FPL makes a substitution.`],
          [`${most.benchPoints} points are on ${own(most.name)} bench.`, `${full(best.player)} has ${share} of them. The bench is having a party.`],
          [`The highest-scoring bench so far is ${own(most.name)}.`, `${most.benchPoints} points, ${share} of them from ${full(best.player)}.`],
          [`${full(best.player)} is on ${own(most.name)} bench with ${best.player.points} points.`, `The whole bench has ${most.benchPoints}.`],
        ],
      }];
    },
  },
  {
    type: "benches-together", theme: "bench", when: ["done"],
    find: (f) => {
      const total = sum(f.everyone.filter((side) => side.team.chip !== "bboost").map((side) => side.benchPoints));
      return total >= 60
        ? [{
            key: "all", look: "number", figure: `${total}`, unit: "points on our benches", label: "All of us together", score: 54,
            say: [
              [`Together we left ${total} points on the bench.`, "FPL can still bring some of them in as substitutions."],
              [`Our benches have ${total} points, all of us together.`, "FPL can still bring in some substitutes."],
              [`All our benches together: ${total} points.`, "The benches are full like a trotro. FPL can still bring some players in."],
              [`We have ${total} points on our benches together.`, "Those do not count, unless FPL makes a substitution."],
            ],
          }]
        : [];
    },
  },
  {
    type: "captains-together", theme: "captains", when: ["between", "done"],
    find: (f) => {
      const total = sum(f.everyone.map((side) => side.captain.worth));
      return total >= 100
        ? [{
            key: "all", look: "number", figure: `${total}`, unit: "captain points", label: "All of us together", score: 47,
            say: [
              [`Together our captains have ${total} points.`, `That is ${f.everyone.length} teams, and each captain counts twice.`],
              [`Our ${f.everyone.length} captains have ${total} points together.`, "Each captain counts twice."],
              [`All our captains together: ${total} points.`, `That is ${f.everyone.length} teams, and each captain counts twice.`],
              [`${total} points from our captains, all of us together.`, "Each captain counts twice."],
            ],
          }]
        : [];
    },
  },
];

// "Nobody else has him" means nothing with one or two teams.
const isTiny = (f: LiveFacts) => f.everyone.length < 3;

function countCaptains(f: LiveFacts) {
  const counts = new Map<number, { player: LivePlayer; count: number }>();
  for (const { captain } of f.everyone) {
    const item = counts.get(captain.player.id) ?? { player: captain.player, count: 0 };
    counts.set(captain.player.id, { ...item, count: item.count + 1 });
  }
  return Array.from(counts.values()).sort((a, b) => b.count - a.count || a.player.name.localeCompare(b.player.name));
}

const seasonPlace = (f: LiveFacts, side: Side) =>
  f.season.find((row) => row.entryId === side.entry.entryId)?.rank ?? 99;

// ------------------------------------------------- What comes next

const NEXT: LiveKind[] = [
  {
    type: "next-match", theme: "next", when: ["between", "locked"],
    find: (f) => {
      const next = f.live.matches.find((match) => match.state === "waiting" && match.kickoffTime);
      if (!next) return [];
      const time = new Date(next.kickoffTime!).toLocaleString("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit" });
      const owned = eachPlayer(f)
        .filter(({ player, active }) => active.length > 0 && (player.club === next.home || player.club === next.away))
        .sort((a, b) => b.active.length - a.active.length);
      const involved = new Set(owned.flatMap(({ active }) => active.map(({ side }) => side.entry.entryId))).size;
      if (involved === 0) return [];
      const [most] = owned;
      const detail = `${ofUs(involved, f)} a player in it. ${full(most.player)} starts in ${most.active.length === 1 ? "1 team" : `${most.active.length} teams`}.`;
      const match = `${next.home} v ${next.away}`;
      return [{
        key: next.id, look: "line", label: time, score: f.live.phase === "between" ? 63 : 57,
        say: [
          [`Next match: ${match}.`, detail],
          [`${match} is the next match.`, detail],
          [`The next match is ${match}.`, `Get the snacks. ${detail}`],
          [`Coming up next: ${match}.`, detail],
        ],
      }];
    },
  },
  {
    type: "most-to-come", theme: "left", when: ["between"],
    find: (f) => {
      const [most] = eachPlayer(f)
        .filter(({ player, active }) => f.hasToPlay(player) && active.length >= 5)
        .sort((a, b) => b.active.length - a.active.length);
      if (!most) return [];
      const owners = tellOwners(most.player.name, most.active.length, most.captains.length, f);
      return [{
        key: most.player.id, player: most.player.id, look: "player", figure: `${most.active.length}`, unit: `of ${f.everyone.length} teams`, label: most.player.club, score: 56,
        say: [
          [`${full(most.player)} still has a match to play.`, owners],
          [`Many of us are waiting for ${full(most.player)}.`, `He still has a match to play. ${owners}`],
          [`Still to play: ${full(most.player)}.`, owners],
          [`${full(most.player)} still has to play this week.`, `Keep the snacks close. ${owners}`],
        ],
      }];
    },
  },
  {
    type: "waiting", theme: "next", when: ["done"],
    find: (f) => {
      const subs = f.everyone.filter((side) =>
        side.squad.some((item) => item.plays && f.isDone(item.player) && f.count(item.player, "minutes") === 0)).length;
      const detail = subs > 0
        ? `${ofUs(subs, f)} someone in the starting team who did not play. FPL can bring in a player from the bench.`
        : "FPL can still add bonus points and make automatic substitutions.";
      return [{
        key: subs, look: "line", score: 80, label: "Waiting for FPL",
        say: [
          ["All matches are over, but the scores are not final.", detail],
          ["Nobody has won yet.", `All matches are over, but FPL is still counting. ${detail}`],
          ["We are waiting for FPL to finish counting.", `All matches are over. ${detail}`],
          ["The scores can still change.", `All matches are over, but FPL still has the calculator. ${detail}`],
        ],
      }];
    },
  },
  {
    type: "deadline", theme: "next", when: ["before"],
    find: (f) => {
      const { nextDeadline, nextGameweekId } = f.live;
      const left = nextDeadline ? new Date(nextDeadline).getTime() - f.now : 0;
      if (!nextDeadline || left <= 0) return [];
      const hours = Math.floor(left / 3_600_000);
      // The countdown at the top is exact, so here "about" is enough.
      const time = hours >= 48 ? `About ${Math.round(left / 86_400_000)} days` : hours >= 2 ? `About ${Math.round(left / 3_600_000)} hours` : hours === 1 ? "A little over an hour" : "Less than an hour";
      return [{
        key: nextGameweekId ?? 0, look: "line", score: hours < 24 ? 90 : 57, label: `Gameweek ${nextGameweekId} deadline`,
        say: [
          [`${time} to the gameweek ${nextGameweekId} deadline.`, "Transfers, captain, bench. Check all three."],
          [`${time} left to change your team.`, `Then gameweek ${nextGameweekId} is closed, and FPL does not hear "I beg".`],
          [`The gameweek ${nextGameweekId} deadline is in ${time.toLowerCase()}.`, "Set your captain before you forget."],
          [`You have ${time.toLowerCase()} to change your team.`, `Then gameweek ${nextGameweekId} is locked.`],
        ],
      }];
    },
  },
  {
    type: "doubt", theme: "doubts", when: QUIET,
    find: (f) =>
      findDoubts(f).slice(0, 2).map(({ player, owners }) => {
        const status = tellStatus(player);
        const had = `${ofUs(owners, f, "had", "had")} ${player.name} in gameweek ${f.live.gameweekId}.`;
        return {
          key: `${player.id}-${player.status}-${player.chance}`, player: player.id, look: "player" as const, figure: player.chance !== null && player.chance > 0 ? `${player.chance}%` : undefined, unit: player.chance ? "chance to play" : undefined, label: player.club,
          score: (f.live.phase === "before" ? 58 : 48) + Math.min(18, owners),
          say: [
            [`${full(player)} ${status}.`, had],
            [`Check your team: ${full(player)} ${status}.`, had],
            [`${full(player)} ${status}.`, `${had} Look at your team.`],
            [`Do you have ${full(player)}? He ${status}.`, had],
          ] as [string, string][],
        };
      }),
  },
  {
    type: "split", theme: "split", when: ["before", "locked"],
    find: (f) => {
      const total = f.everyone.length;
      const [closest] = regularTeams(f)
        .filter(({ owners }) => owners >= total * 0.35 && owners <= total * 0.65)
        .sort((a, b) => Math.abs(a.owners - total / 2) - Math.abs(b.owners - total / 2) || b.player.points - a.player.points);
      if (!closest || total < 6) return [];
      const { player, owners } = closest;
      const without = total - owners;
      const when = f.live.phase === "before" ? ` in gameweek ${f.live.gameweekId}` : "";
      const have = when ? "had" : "have";
      return [{
        key: player.id, player: player.id, look: "versus", label: `The biggest split${when}`, score: 60,
        sides: [{ name: `With ${player.name}`, value: owners, unit: "teams" }, { name: "Without him", value: without, unit: "teams" }],
        say: [
          [`${owners} of us ${have} ${full(player)}, and ${without} ${when ? "did" : "do"} not.`, "We cannot agree on this one."],
          [`The group is split on ${full(player)}.`, `${owners} teams ${have} him${when}, and ${without} ${when ? "did" : "do"} not.`],
          [`We cannot agree on ${full(player)}.`, `${owners} teams ${have} him${when}, and ${without} ${when ? "did" : "do"} not.`],
          [`${owners} teams ${have} ${full(player)}${when}, and ${without} ${when ? "did" : "do"} not.`, "One group will be right."],
        ],
      }];
    },
  },
  {
    type: "most-owned", theme: "split", when: ["before", "after"],
    find: (f) => {
      const [most] = regularTeams(f).sort((a, b) => b.owners - a.owners);
      const total = f.everyone.length;
      return most && total >= 6 && most.owners >= total * 0.7
        ? [{
            key: most.player.id, player: most.player.id, look: "number", figure: `${most.owners}`, unit: `of ${total} teams`, score: 46,
            say: [
              [`Most of us had ${full(most.player)} in gameweek ${f.live.gameweekId}.`, `${most.owners} of ${total} teams. Somebody add him to the WhatsApp group.`],
              [`${full(most.player)} was in ${most.owners} of our ${total} teams.`, `No player was in more teams in gameweek ${f.live.gameweekId}.`],
              [`Our most popular player: ${full(most.player)}.`, `${most.owners} of ${total} teams had him in gameweek ${f.live.gameweekId}.`],
              [`${most.owners === total ? "All" : "Almost all"} of us had ${full(most.player)}.`, `${most.owners} of ${total} teams had him in gameweek ${f.live.gameweekId}.`],
            ],
          }]
        : [];
    },
  },
];

// Without Free Hit teams: those go back to the old team after one gameweek.
function regularTeams(f: LiveFacts) {
  return f.live.players.map((player) => ({
    player,
    owners: f.ownersOf(player.id).filter(({ side }) => f.live.phase === "locked" || side.team.chip !== "freehit").length,
  })).filter(({ owners }) => owners > 0);
}

const isDoubtful = (player: LivePlayer) => player.status !== "a";

function findDoubts(f: LiveFacts) {
  return regularTeams(f)
    .filter(({ player, owners }) => isDoubtful(player) && owners >= (f.live.phase === "before" ? 2 : 4))
    .sort((a, b) => b.owners - a.owners);
}

// Only what FPL says, never why.
function tellStatus(player: LivePlayer): string {
  if (player.status === "i") return "is injured, says FPL";
  if (player.status === "s") return "is suspended, says FPL";
  if (player.status === "d") {
    return player.chance === null ? "is doubtful, says FPL" : `has a ${player.chance}% chance to play, says FPL`;
  }
  return "is not available, says FPL";
}

// ------------------------------------------------------- About me

// The team with the score closest to mine, among the teams I play against.
function findRival(f: LiveFacts, me: Side): Side | undefined {
  return (f.race.includes(me) ? f.race : f.everyone)
    .filter((side) => side !== me)
    .sort((a, b) => Math.abs(a.points - me.points) - Math.abs(b.points - me.points) || b.points - a.points)[0];
}

const ME: LiveKind[] = [
  {
    type: "my-captain", theme: "my-captain", when: ["locked", ...PLAYING], mine: true,
    find: (f) => {
      if (!f.me) return [];
      const { player, worth } = f.me.captain;
      const same = f.everyone.filter((side) => side.captain.player.id === player.id).length - 1;
      const others = same === 0 ? "Nobody else chose him." : `${same === 1 ? "1 other team" : `${same} other teams`} chose him too.`;
      const base = { key: `${player.id}`, player: player.id, star: f.me.entry.entryId, look: "player" as const };
      if (!f.lastMatch(player)) {
        return [{
          ...base, key: `${player.id}-waiting`, label: "Your captain", score: 78,
          say: [
            [`Your captain ${full(player)} has not played yet.`, others],
            [`${full(player)} is your captain, and still has to play.`, others],
            [`Your captain ${full(player)} is still to come.`, `His points count twice. ${others}`],
            [`Your captain is ${full(player)}.`, `He has not played yet, and his points count twice. ${others}`],
          ],
        }];
      }
      const isOver = f.isDone(player);
      const vice = f.me.squad.find((item) => item.pick.isViceCaptain);
      if (isOver && f.count(player, "minutes") === 0 && vice && f.live.phase !== "done") {
        const armband = `${full(vice.player)} becomes your captain if he plays.`;
        return [{
          ...base, key: `${player.id}-absent`, label: matchLabel(player, f) ?? "Your captain", score: 90,
          say: [
            [`Your captain ${full(player)} did not play.`, armband],
            [`Your captain ${full(player)} got no minutes.`, armband],
            [`No minutes for your captain ${full(player)}.`, armband],
            [`${full(player)}, your captain, did not play.`, `Do not panic yet. ${armband}`],
          ],
        }];
      }
      return [{
        ...base, figure: `${worth}`, unit: unitOf(worth), label: matchLabel(player, f) ?? "Your captain", score: 88,
        say: [
          [`Your captain ${full(player)} has ${pts(worth)}${isOver ? "" : " so far"}.`, `${player.points}, counted twice. ${others}`],
          [`${pts(worth)} from your captain ${full(player)}${isOver ? "" : " so far"}.`, `${player.points}, counted twice. ${others}`],
          [`${full(player)} gave you ${pts(worth)} as captain${isOver ? "" : " so far"}.`, `That is ${player.points}, counted twice. ${others}`],
          [`Your captain ${full(player)}: ${pts(worth)}${isOver ? "" : " so far"}.`, `He has ${player.points}, and a captain counts twice. ${others}`],
        ],
      }];
    },
  },
  {
    type: "my-best", theme: "my-player", when: PLAYING, mine: true,
    find: (f) => {
      const best = f.me?.squad
        .filter((item) => item.plays && item.times === 1 && f.lastMatch(item.player))
        .sort((a, b) => b.player.points - a.player.points)[0];
      if (!f.me || !best || best.player.points < 5) return [];
      const owners = f.ownersOf(best.player.id).filter(({ owned }) => owned.plays).length;
      const others = owners === 1 ? "Nobody else has him in the starting team." : `${owners === 2 ? "1 other team has" : `${owners - 1} other teams have`} him in the starting team too.`;
      return [{
        key: best.player.id, player: best.player.id, star: f.me.entry.entryId, look: "player", figure: `${best.player.points}`, unit: unitOf(best.player.points), label: matchLabel(best.player, f), score: 80,
        say: [
          [`${full(best.player)} has ${pts(best.player.points)} for you.`, `Your best player, not counting the captain. ${others}`],
          [`Your best player, not counting the captain: ${full(best.player)}.`, `${pts(best.player.points)}. ${others}`],
          [`${full(best.player)} brought you ${pts(best.player.points)}.`, `Not counting the captain, nobody in your team has more. ${others}`],
          [`${pts(best.player.points)} for you from ${full(best.player)}.`, `Not counting the captain, he is your best. Say thank you. ${others}`],
        ],
      }];
    },
  },
  {
    type: "my-rival", theme: "my-rival", when: PLAYING, mine: true,
    find: (f) => {
      const { me } = f;
      if (!me) return [];
      const rival = findRival(f, me);
      // Before either of us has a player who started, there is nothing to tell.
      if (!rival || me.left.length + rival.left.length >= 22) return [];
      const gap = me.points - rival.points;
      const left = f.live.phase === "done" ? "" : ` ${leftOfTwo("You", me.left.length, rival.name, rival.left.length)}`;
      return [{
        duel: sideDuel(me, rival), key: rival.entry.entryId, star: rival.entry.entryId, look: "versus", label: "Your closest rival", score: 84,
        sides: [{ name: "You", value: me.points, unit: unitOf(me.points) }, { name: rival.name, person: rival.entry.managerName, value: rival.points, unit: unitOf(rival.points) }],
        say: gap === 0
          ? [
              [`You and ${rival.name} have the same score.`, `${pts(me.points)} each.${left}`],
              [`You and ${rival.name} are level on ${pts(me.points)}.`, `Nobody is closer to you.${left}`],
              [`You have the same score as ${rival.name}: ${pts(me.points)}.`, `Two teams, one seat.${left}`],
              [`No gap between you and ${rival.name}.`, `${pts(me.points)} each.${left}`],
            ]
          : gap > 0
            ? [
                [`You are ${pts(gap)} ahead of ${rival.name}.`, `Nobody is closer to you.${left}`],
                [`${rival.name} are ${pts(gap)} behind you.`, `That is your closest rival.${left}`],
                [`You lead ${rival.name} by ${pts(gap)}.`, `Do not relax yet.${left}`],
                [`${rival.name} are closest to you, ${pts(gap)} behind.`, `Keep the door locked.${left}`],
              ]
            : [
                [`${rival.name} are ${pts(-gap)} ahead of you.`, `Nobody is closer to you.${left}`],
                [`You are ${pts(-gap)} behind ${rival.name}.`, `That is your closest rival.${left}`],
                [`You need ${pts(-gap)} to catch ${rival.name}.`, `Nobody is closer to you.${left}`],
                [`${rival.name} are closest to you, ${pts(-gap)} ahead.`, `That is the next one to catch.${left}`],
              ],
      }];
    },
  },
  {
    type: "my-chase", theme: "my-chase", when: ["live", "between"], mine: true,
    find: (f) => {
      const { me } = f;
      if (!me || me.left.length === 0) return [];
      const group = f.race.includes(me) ? f.race : f.everyone;
      // The highest team that is not too far away for the players I have left.
      const target = group.find((side) => side.points > me.points && side.points - me.points <= me.left.length * 5);
      if (!target || target === findRival(f, me)) return [];
      const gap = target.points - me.points;
      const place = ordinal(placeIn(group, target));
      const [mine, theirs] = [me.left.length, target.left.length];
      const left = leftOfTwo("You", mine, target.name, theirs);
      return [{
        duel: sideDuel(me, target), key: target.entry.entryId, star: target.entry.entryId, look: "number", figure: `${gap}`, unit: `${unitOf(gap)} behind`, label: "Who you can catch", score: 76,
        say: [
          [`You can still catch ${target.name}.`, `They are ${place}, ${pts(gap)} ahead. ${left}`],
          [`${target.name} are ${pts(gap)} ahead of you, in ${place} place.`, `There is still time. ${left}`],
          [`You are ${pts(gap)} away from ${place} place.`, mine === theirs ? `${target.name} are there. ${left}` : `${target.name} are there, with ${playersLeft(theirs)}. You have ${playersLeft(mine)}.`],
          [`You need ${pts(gap)} to catch ${target.name}.`, `That is ${place} place. ${left}`],
        ],
      }];
    },
  },
  {
    type: "my-left", theme: "my-left", when: ["live", "between"], mine: true,
    find: (f) => {
      const left = f.me?.left ?? [];
      if (!f.me || left.length === 0 || left.length > 6) return [];
      const names = listNames(left.map((item) => (item.times > 1 ? `${item.player.name} (${item.player.club}, captain)` : full(item.player))));
      return [{
        key: left.length, players: left.map((item) => item.player.id), look: "line", label: "Still to come for you", score: 66, star: f.me.entry.entryId,
        say: [
          [`You have ${players(left.length)} left to play.`, `${names}.`],
          [`${players(left.length)} still to play for you.`, `${names}.`],
          [`You are still waiting for ${players(left.length)}.`, `${names}.`],
          [`Your week is not over: ${playersLeft(left.length)}.`, `Keep the snacks close. ${names}.`],
        ],
      }];
    },
  },
  {
    type: "my-bench", theme: "my-bench", when: PLAYING, mine: true,
    find: (f) => {
      if (!f.me || f.me.benchPoints < 4) return [];
      const { benchPoints, team } = f.me;
      const best = f.me.squad.filter((item) => !item.plays).sort((a, b) => b.player.points - a.player.points)[0];
      const most = `${full(best.player)} has ${best.player.points === benchPoints ? "all" : best.player.points} of them.`;
      const rule = team.chip === "bboost" ? "Your Bench Boost counts in FPL, but not with us." : f.live.phase === "done" ? "FPL can still bring one in as a substitution." : "They only count if FPL brings one in as a substitution.";
      return [{
        key: "bench", players: [best.player.id], look: "number", figure: `${benchPoints}`, unit: `${unitOf(benchPoints)} on your bench`, label: "Your bench", star: f.me.entry.entryId, score: 54 + Math.min(16, benchPoints),
        say: [
          [`You have ${pts(benchPoints)} on your bench.`, `${most} ${rule}`],
          [`Your bench has ${pts(benchPoints)}.`, `${most} ${rule}`],
          [`Your bench scored ${pts(benchPoints)}.`, `${most} ${rule} We move.`],
          [`${full(best.player)} is on your bench with ${pts(best.player.points)}.`, `The whole bench has ${benchPoints}. ${rule}`],
        ],
      }];
    },
  },
  {
    type: "my-day", theme: "my-day", when: ["live", "between", "done"], mine: true,
    find: (f) => {
      const before = placesBeforeToday(f);
      const { me } = f;
      if (!before || !me || !f.today) return [];
      const gained = me.points - me.team.pointsBeforeToday!;
      const from = before.get(me.entry.entryId)!;
      const to = placeIn(f.everyone, me);
      const day = dayWord(f.today, f);
      if (gained <= 0) return [];
      const move = from === to ? `You stay ${ordinal(to)} among all of us.` : `You went ${from > to ? "up " : ""}from ${ordinal(from)} to ${ordinal(to)} among all of us.`;
      return [{
        key: f.today, look: "number", figure: `+${gained}`, unit: `${unitOf(gained)} ${day}`, label: "Your day", star: me.entry.entryId, score: 62 + Math.min(14, Math.abs(from - to) * 2),
        say: [
          [`You got ${pts(gained)} ${day}.`, move],
          [`${pts(gained)} for you ${day}.`, move],
          [`You scored ${pts(gained)} ${day}.`, move],
          [`${pts(gained)} more for you ${day}.`, `More meat in the soup. ${move}`],
        ],
      }];
    },
  },
  {
    type: "my-only", theme: "my-player", when: ["locked"], mine: true,
    find: (f) => {
      const only = f.me?.squad.filter((item) => item.plays && f.ownersOf(item.player.id).length === 1) ?? [];
      if (!f.me || only.length === 0 || isTiny(f)) return [];
      const names = listNames(only.slice(0, 3).map((item) => full(item.player)));
      const one = only.length === 1;
      return [{
        key: "only", players: only.slice(0, 3).map((item) => item.player.id), look: "line", label: "Only you", score: 72, star: f.me.entry.entryId,
        say: [
          [`Only you have ${names}.`, one ? "No other team in the group has him." : `You have ${only.length} players that nobody else picked.`],
          [`Nobody else has ${names}.`, "If it goes well, you gain on everyone."],
          [`${names}: only in your team.`, "The rest of us will be watching."],
          [`You are alone with ${names}.`, "If it works, we will hear about it."],
        ],
      }];
    },
  },
  {
    type: "my-doubts", theme: "my-player", when: QUIET, mine: true,
    find: (f) => {
      if (!f.me || f.me.team.chip === "freehit") return [];
      const doubts = f.me.squad.filter((item) => isDoubtful(item.player));
      if (doubts.length === 0) return [];
      // More than four would not fit in a headline.
      const all = doubts.map((item) => full(item.player));
      const names = all.length > 4 ? `${all.slice(0, 3).join(", ")} and ${all.length - 3} more` : listNames(all);
      const details = `${doubts.slice(0, 3).map((item) => `${item.player.name} ${tellStatus(item.player).replace(", says FPL", "")}`).join(". ")}, says FPL.`;
      return [{
        key: doubts.map((item) => `${item.player.id}${item.player.status}`).join("-"), players: doubts.map((item) => item.player.id), look: "line", label: `Your team of gameweek ${f.live.gameweekId}`, score: f.live.phase === "before" ? 92 : 70, star: f.me.entry.entryId,
        say: [
          [`Check ${names} before the deadline.`, details],
          [`FPL has news about ${names}.`, details],
          [`${names} may miss the next match.`, details],
          [`Look at your team: news about ${names}.`, details],
        ],
      }];
    },
  },
  {
    type: "my-season-chase", theme: "my-chase", when: ["after", "before", "locked"], mine: true,
    find: (f) => {
      const index = f.season.findIndex((row) => row.entryId === f.me?.entry.entryId);
      const mine = f.season[index];
      if (!f.me || !mine) return [];
      const above = f.season.slice(0, index).reverse().find((row) => row.points > mine.points);
      const below = f.season.find((row) => row.points < mine.points);
      const other = above ?? below;
      if (!other) return [];
      const gap = Math.abs(other.points - mine.points);
      const name = f.name(other.entryId);
      return [{
        duel: pointsDuel([[mine.entryId, mine.points], [other.entryId, other.points]], "season "), key: other.entryId, look: "versus", label: "Your season", score: 78, star: undefined,
        sides: [{ name: "You", value: mine.points, unit: unitOf(mine.points) }, { name, person: f.live.board.entries.find((entry) => entry.entryId === other.entryId)?.managerName, value: other.points, unit: unitOf(other.points) }],
        say: above
          ? [
              [`${name} are ${pts(gap)} above you in the season.`, `From ${ordinal(mine.rank)} place, that is the next one to catch.`],
              [`You are ${pts(gap)} behind ${name} in the season.`, `That is ${ordinal(mine.rank)} place against ${ordinal(other.rank)}.`],
              [`You need ${pts(gap)} to catch ${name} in the season.`, `${ordinal(mine.rank)} place is chasing ${ordinal(other.rank)}.`],
              [`Next to catch in the season: ${name}.`, `They are ${ordinal(other.rank)}, ${pts(gap)} ahead.`],
            ]
          : [
              [`You lead the season by ${pts(gap)}.`, `${name} are closest.`],
              [`You are first in the season.`, `${name} are ${pts(gap)} behind you.`],
              [`You are first in the season, ${pts(gap)} ahead.`, `${name} are next. Everybody is chasing you.`],
              [`${name} are ${pts(gap)} behind you in the season.`, `First place needs a good lock on the door.`],
            ],
      }];
    },
  },
  {
    type: "my-form", theme: "my-form", when: QUIET, mine: true,
    find: (f) => {
      const { me } = f;
      if (!me) return [];
      const earlier = f.weeks
        .filter((week) => week.isFinal && week.gameweek < f.live.gameweekId)
        .flatMap((week) => week.entries.filter((entry) => entry.entryId === me.entry.entryId && entry.note === null && entry.sharksPoints !== null))
        .map((entry) => entry.sharksPoints!);
      if (earlier.length < 4) return [];
      const average = Math.round(sum(earlier) / earlier.length);
      const difference = me.points - average;
      const isBest = me.points > Math.max(...earlier);
      if (!isBest && Math.abs(difference) < 5) return [];
      return [{
        key: "form", look: "number", figure: `${difference > 0 ? "+" : "\u2212"}${Math.abs(difference)}`, unit: `${unitOf(Math.abs(difference))} ${difference > 0 ? "above" : "below"} your average`, label: "You against your average", score: isBest ? 82 : 60, star: me.entry.entryId,
        say: isBest
          ? [
              [`Your best score of the season: ${pts(me.points)}.`, `Your average before was ${average}.`],
              [`You have a new personal best: ${pts(me.points)}.`, `Your average before this week was ${average}.`],
              [`You have never scored more this season: ${pts(me.points)}.`, `Your average before was ${average}.`],
              [`A season best for you: ${pts(me.points)}.`, `Your average before was ${average}. Take a screenshot.`],
            ]
          : difference > 0
            ? [
                [`You scored ${pts(difference)} more than usual.`, `${pts(me.points)}. Your average before was ${average}.`],
                [`You were ${pts(difference)} above your average.`, `You got ${me.points}. Your average before was ${average}.`],
                [`A good week for you: ${pts(me.points)}.`, `Your average before was ${average}.`],
                [`A better week than usual for you: ${pts(me.points)}.`, `Your average before was ${average}. More of this, please.`],
              ]
            : [
                [`You scored ${pts(-difference)} less than usual.`, `${pts(me.points)}. Your average before was ${average}. Next week starts from zero.`],
                [`You were ${pts(-difference)} below your average.`, `You got ${me.points}. Your average before was ${average}.`],
                [`A lower score than usual for you: ${pts(me.points)}.`, `Your average before was ${average}. We move.`],
                [`You got ${pts(me.points)} this week.`, `Your average before was ${average}. Next week, please.`],
              ],
      }];
    },
  },
];

export const LIVE_KINDS: LiveKind[] = [...RACE, ...ON_THE_PITCH, ...CHOICES, ...NEXT, ...ME];
