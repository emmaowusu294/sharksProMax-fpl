import { listNames, ordinal, pts } from "../stories/week";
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
  // Two people with a number each, for a "versus" story.
  sides?: { name: string; value: number }[];
  // Whose score opens when you tap it.
  star?: number;
  // The player it is about. One player gets one story in the league part.
  player?: number;
  // Headline and detail, in several wordings.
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

const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);
const players = (count: number) => (count === 1 ? "1 player" : `${count} players`);
const times = (count: number, one: string) =>
  count === 1 ? `${one[0] === "a" ? "an" : "a"} ${one}` : `${count} ${one}s`;

function dayWord(day: string, facts: LiveFacts): string {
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

// "14 of us play Haaland, 9 as captain." Playing means: not on the bench.
function tellOwners(name: string, active: number, captains: number, facts: LiveFacts): string {
  const armband = captains === 0 ? "" : captains < active ? `, ${captains} as captain` : active === 1 ? ", as captain" : ", all as captain";
  return `${ofUs(active, facts, "plays", "play")} ${name}${armband}.`;
}

const topTwo = (facts: LiveFacts) => {
  const [first, second, third] = facts.race;
  return first && second && first.points > second.points && second.points > (third?.points ?? -99)
    ? { first, second, gap: first.points - second.points }
    : null;
};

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
        key: "top", score: a === b ? 50 : 62 + Math.min(10, Math.abs(a - b) * 2), look: "versus",
        label: "Players still to come",
        sides: [{ name: first.name, value: a }, { name: second.name, value: b }],
        say: a === b
          ? [
              ["Same number of players to come.", `${first.name} and ${second.name} have ${a} each.`],
              [`${a} each to come.`, `${first.name} and ${second.name} have the same number left.`],
              ["Even at the top, in players left.", `${a} for ${first.name}, ${b} for ${second.name}.`],
              ["Nobody has an extra seat on the trotro.", `${first.name} and ${second.name} both have ${a} to come.`],
            ]
          : [
              [`${a > b ? first.name : second.name} has more players to come.`, `${Math.max(a, b)} against ${Math.min(a, b)}.`],
              ["The top two are not done.", `${first.name} has ${players(a)} left, and ${second.name} has ${b}.`],
              [`${players(a)} left for ${first.name}, ${b} for ${second.name}.`, "That is the race at the top."],
              ["Count the players, not only the points.", `${first.name} has ${a} to come. ${second.name} has ${b}.`],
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
      const next = second.left.slice().sort((a, b) => b.times - a.times)[0];
      const captain = next.times > 1 ? ` One of them is the captain, ${next.player.name}.` : "";
      const left = second.left.length;
      return [{
        key: "top", score: f.live.phase === "between" ? 70 : 56, look: "number", label: "Points needed", figure: `${gap + 1}`, star: second.entry.entryId,
        say: [
          [`What ${second.name} needs: ${gap + 1} more than ${first.name} gets.`, `${players(left)} still to come.${left > 1 ? captain : ""}`],
          [`${second.name} is ${gap} behind, with ${players(left)} to come.`, `To go past ${first.name}, ${second.name} needs ${gap + 1} more than ${first.name} gets from here.`],
          [`The sum for ${second.name}: ${gap + 1}.`, `That many more than ${first.name} gets from here, and ${second.name} goes past. ${players(left)} to come.`],
          [`First place is not decided.`, `${second.name} goes past with ${gap + 1} more than ${first.name} gets from here, and has ${players(left)} to come.`],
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
              [`${best.name} has the most points of all: ${best.points}.`, "But not in this week's entries."],
              [`The top score so far is outside the entries.`, `${best.name} has ${best.points}.`],
              [`${best.points} for ${best.name}, just for fun.`, "The most of anyone so far, without being in this week."],
              [`${best.name} is above everyone, from the side.`, `${best.points} points, and not in this week's entries.`],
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
        key: `${best.side.entry.entryId}-${f.today}`, score: 58 + Math.min(20, up * 2), look: "number", figure: `+${up}`, star: best.side.entry.entryId,
        label: "Among everyone",
        say: [
          [`${best.side.name} moved up ${up} places ${day}.`, `From ${ordinal(best.from)} to ${ordinal(best.to)}, with ${pts(gained)}.`],
          [`The biggest climb ${day}: ${best.side.name}.`, `${pts(gained)}, and ${ordinal(best.to)} place now, after ${ordinal(best.from)}.`],
          [`${best.side.name} found the stairs ${day}.`, `${ordinal(best.from)} before, ${ordinal(best.to)} now.`],
          [`${pts(gained)} ${day} for ${best.side.name}.`, `That is a jump from ${ordinal(best.from)} to ${ordinal(best.to)}.`],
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
        key: `${best.side.entry.entryId}-${f.today}`, score: 50 + Math.min(20, best.gained - next.gained), look: "number", figure: `+${best.gained}`, star: best.side.entry.entryId,
        say: [
          [`Nobody got more ${day} than ${best.side.name}.`, `${pts(best.gained)}, so far.`],
          [`${best.side.name} had the best day.`, `${pts(best.gained)} ${day}. The next best was ${next.gained}.`],
          [`${best.side.name} ate well ${day}.`, `${pts(best.gained)} from one day of matches.`],
          [`${pts(best.gained)} ${day} for ${best.side.name}.`, `The most of anyone. ${next.gained} was next.`],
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
          key: `${player.id}-${goals}-${assists}`, player: player.id, look: "player" as const, figure: `${player.points}`, label: matchLabel(player, f),
          score: 40 + goals * 9 + assists * 4 + Math.min(14, active.length) + Math.min(8, captains.length) + freshness(player, f),
          say: [
            [`${player.name}: ${did}.`, owners],
            [`${player.name} has ${did}.`, `${pts(player.points)} so far. ${owners}`],
            [`${did[0].toUpperCase()}${did.slice(1)} for ${player.name}.`, owners],
            [`Look at ${player.name}: ${did}.`, `That is ${pts(player.points)}. ${owners}`],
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
          key: `${player.id}-${assists}`, player: player.id, look: "player" as const, figure: `${player.points}`, label: matchLabel(player, f),
          score: 46 + assists * 4 + Math.min(12, active.length) + freshness(player, f),
          say: [
            [`${player.name} is sharing: ${assists} assists.`, owners],
            [`${assists} assists for ${player.name}.`, owners],
            [`${player.name} has set up ${assists} goals.`, `${pts(player.points)} so far. ${owners}`],
            [`${player.name} brings the plates, others eat.`, `${assists} assists. ${owners}`],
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
        .map(({ club, player, owners }) => ({
          key: club, look: "line" as const, label: matchLabel(player, f), score: 44 + Math.min(16, owners) + freshness(player, f),
          say: [
            [`${club} kept a clean sheet.`, `${ofUs(owners, f, "plays", "play")} a ${club} goalkeeper or defender.`],
            [`Nobody scored against ${club}.`, `${ofUs(owners, f)} a goalkeeper or defender from there.`],
            [`The gate stayed closed at ${club}.`, `${ofUs(owners, f)} someone in that defence.`],
            [`Clean sheet: ${club}.`, `${ofUs(owners, f)} at least one of the defenders or the goalkeeper.`],
          ] as [string, string][],
        }));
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
            [`Red card for ${player.name}.`, owners],
            [`${player.name} was sent off.`, `${pts(player.points)} so far. ${owners}`],
            [`An early bath for ${player.name}.`, `A red card. ${owners}`],
            [`${player.name} saw red.`, owners],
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
                [`${player.name} saved a penalty.`, owners],
                [`Penalty saved by ${player.name}!`, owners],
                [`${player.name} said no from the spot.`, `A penalty save. ${owners}`],
                [`Big hands from ${player.name}.`, `A penalty save, and ${pts(player.points)} so far. ${owners}`],
              ]
            : [
                [`${player.name} missed a penalty.`, owners],
                [`A penalty miss for ${player.name}.`, owners],
                [`Not from the spot this time, ${player.name}.`, `A missed penalty. ${owners}`],
                [`The penalty did not go in for ${player.name}.`, owners],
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
          key: `${player.id}-${saves}`, player: player.id, look: "player" as const, figure: `${saves}`, label: matchLabel(player, f), score: 42 + saves + Math.min(10, active.length) + freshness(player, f),
          say: [
            [`${saves} saves from ${player.name}.`, owners],
            [`${player.name} is busy: ${saves} saves.`, owners],
            [`${player.name} has stopped ${saves} shots.`, owners],
            [`A long day at the gate for ${player.name}.`, `${saves} saves so far. ${owners}`],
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
          [`A quiet one from ${player.name}.`, `${pts(player.points)}. ${owners}`],
          [`${pts(player.points)} from ${player.name}. That was all.`, owners],
          [`${player.name} kept it calm. Too calm.`, `${pts(player.points)}. ${owners}`],
          [`Not ${player.name}'s day.`, `${pts(player.points)}. ${owners}`],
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
        key: first.player.id, player: first.player.id, look: "number", figure: `${first.count}`, score: 82, label: "Captain choices",
        say: [
          [`${first.count} of us made ${first.player.name} captain.`, second ? `${second.player.name} is next with ${second.count}.` : "Nobody chose anyone else."],
          [`${first.player.name} has the most armbands: ${first.count}.`, rest > 0 ? `${rest} of us went another way.` : "Everybody agreed."],
          [`The favourite captain is ${first.player.name}.`, `${first.count} of ${f.everyone.length} teams. We chose ${counts.length === 1 ? "one captain" : `${counts.length} different captains`} between us.`],
          [`${first.count} armbands for ${first.player.name}.`, second ? `${second.count} for ${second.player.name}.` : "And none for anyone else."],
        ],
      }];
    },
  },
  {
    type: "lone-captain", theme: "unique", when: ["locked"],
    find: (f) => {
      const lone = f.everyone.find((side) => countCaptains(f).find((item) => item.player.id === side.captain.player.id)!.count === 1);
      if (!lone) return [];
      const captain = lone.captain.player;
      return [{
        key: lone.entry.entryId, look: "line", score: 66, star: lone.entry.entryId, player: captain.id,
        say: [
          [`Only ${lone.name} made ${captain.name} captain.`, "The rest of us chose someone else."],
          [`${lone.name} is alone with ${captain.name} as captain.`, "Brave. Let us see."],
          [`One armband for ${captain.name}, from ${lone.name}.`, "Nobody else did that."],
          [`${lone.name} took another road.`, `The captain is ${captain.name}, and nobody else chose that.`],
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
      const who = names.length <= 3 ? listNames(names) : people(names.length);
      const has = names.length === 1 ? "has" : "have";
      return [{
        key: `${best.player.id}`, player: best.player.id, look: "number", figure: `${best.player.points * 2}`, label: "Captains so far",
        score: 50 + Math.min(20, best.player.points) + (names.length <= 3 ? 6 : 0),
        say: [
          [`The best captain so far: ${best.player.name}.`, `${best.player.points * 2} points, counted twice, for ${who}.`],
          [`${best.player.name} is worth the armband.`, `${who} ${has} ${best.player.points * 2} points from it.`],
          [`No captain has more than ${best.player.name}.`, `${best.player.points} points, times two. ${who} chose well.`],
          [`${who} picked the right captain, so far.`, `${best.player.name} has brought ${best.player.points * 2} points.`],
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
              [`${worst.player.name} was quiet with the armband.`, `${pts(worst.player.points)}, times two, for ${worst.count} of us.`],
              [`${worst.count} of us had ${worst.player.name} as captain.`, `${pts(worst.player.points)}, times two. It happens to the best of us.`],
              [`The armband was heavy for ${worst.player.name}.`, `${pts(worst.player.points * 2)} each for ${worst.count} of us.`],
              [`A quiet captain: ${worst.player.name}.`, `${worst.count} of us got ${pts(worst.player.points * 2)} from it.`],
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
      const list = listNames(groups.map((group) => `${group.sides.length} ${group.chip}`));
      const [first] = groups;
      const who = first.sides.length <= 3 ? listNames(first.sides.map((side) => side.name)) : people(first.sides.length);
      return [{
        key: "all", look: "number", figure: `${total}`, label: "Chips this gameweek", score: f.live.phase === "locked" ? 64 + Math.min(12, total * 2) : 45,
        say: [
          [`${total === 1 ? "One chip was" : `${total} chips were`} played this week.`, `${list}.`],
          [`${who} went for the ${first.chip}.`, `Together we played ${total === 1 ? "1 chip" : `${total} chips`} this week.`],
          [`Chips on the table: ${total}.`, `${list}.`],
          [`Together we used ${total === 1 ? "1 chip" : `${total} chips`}.`, `${list}.`],
        ],
      }];
    },
  },
  {
    type: "only-one", theme: "unique", when: ["locked", "live", "between", "done"],
    find: (f) => {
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
      const { side } = best.active[0];
      return [{
        key: `${player.id}-${isLocked}`, player: player.id, look: "player", figure: isLocked ? undefined : `${player.points}`, star: side.entry.entryId, label: isLocked ? player.club : matchLabel(player, f),
        score: isLocked ? 62 : 48 + Math.min(20, player.points) + freshness(player, f),
        say: isLocked
          ? [
              [`Only ${side.name} has ${player.name}.`, "Nobody else in the group does."],
              [`${player.name} is in one team: ${side.name}'s.`, `The other ${f.everyone.length - 1} of us will be watching.`],
              [`${side.name} has ${player.name} alone.`, "If it works, only one of us smiles."],
              [`One of us believes in ${player.name}.`, `That is ${side.name}.`],
            ]
          : [
              [`Only ${side.name} has ${player.name}.`, `${pts(player.points)} so far, and nobody else gets them.`],
              [`${side.name} has a secret: ${player.name}.`, `${pts(player.points)}, and no other team has this player.`],
              [`${player.name} is playing for ${side.name} only.`, `${pts(player.points)} so far that the rest of us do not have.`],
              [`${pts(player.points)} from ${player.name}, for ${side.name} alone.`, "Nobody else has this player."],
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
      const some = (list: Owned[]) => listNames(list.sort((x, y) => y.times - x.times || y.player.points - x.player.points).slice(0, 2).map((x) => x.player.name));
      const what = isLocked ? "The top two of the season" : "The top two";
      return [{
        key: `${one.entry.entryId}-${two.entry.entryId}-${isLocked}`, look: "number", figure: `${same}/11`, label: "The same players at the top", score: isLocked ? 70 : 48,
        say: [
          [`${one.name} and ${two.name} share ${players(same)}.`, `The other ${a.length} decide it. ${one.name} has ${some(a)}, ${two.name} has ${some(b)}.`],
          [`${what} differ in ${players(a.length)}.`, `${some(a)} for ${one.name}, ${some(b)} for ${two.name}.`],
          [`${one.name} against ${two.name}: ${a.length} different players.`, `${one.name} has ${some(a)}. ${two.name} has ${some(b)}.`],
          [`Same league, ${a.length} different players.`, `${what}: ${one.name} with ${some(a)}, ${two.name} with ${some(b)}.`],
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
        key: most.entry.entryId, look: "number", figure: `${most.benchPoints}`, star: most.entry.entryId, label: "On the bench", score: 46 + Math.min(18, most.benchPoints),
        say: [
          [`${most.name}'s bench is having a party.`, `${most.benchPoints} points are sitting there, ${share} of them from ${best.player.name}.`],
          [`${most.benchPoints} points on ${most.name}'s bench.`, `${best.player.name} has ${share} of them.`],
          [`The strongest bench so far: ${most.name}'s.`, `${most.benchPoints} points in warm jackets.`],
          [`${best.player.name} is on ${most.name}'s bench.`, `${best.player.points} points there, and ${most.benchPoints} on the whole bench.`],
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
            key: "all", look: "number", figure: `${total}`, label: "All of us together", score: 54,
            say: [
              [`Together we left ${total} points on our benches.`, "Automatic substitutions can still save a few."],
              [`${total} points stayed on our benches, all of us together.`, "FPL can still bring some of them in."],
              [`Together, our benches have ${total} points.`, "Enough to fill a trotro. Some can still come in as automatic substitutions."],
              [`Our benches scored ${total} together.`, "Nobody planned that. Automatic substitutions can still change it."],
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
            key: "all", look: "number", figure: `${total}`, label: "All of us together", score: 47,
            say: [
              [`Together our captains have ${total} points.`, `That is all ${f.everyone.length} armbands, counted twice.`],
              [`${total} points from our captains, all of us together.`, "Counted twice, as our rules say."],
              [`Our ${f.everyone.length} captains have ${total} points together.`, "Each one counts twice."],
              [`Add up all our captains and you get ${total}.`, `${f.everyone.length} teams together, each captain counted twice.`],
            ],
          }]
        : [];
    },
  },
];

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
      const detail = `${ofUs(involved, f)} somebody in it. ${most.player.name} is in ${most.active.length === 1 ? "1 team" : `${most.active.length} teams`}.`;
      const match = `${next.home} v ${next.away}`;
      return [{
        key: next.id, look: "line", label: time, score: f.live.phase === "between" ? 63 : 57,
        say: [
          [`Next up: ${match}.`, detail],
          [`${match} is next.`, detail],
          [`Coming up: ${match}.`, detail],
          [`Get the snacks. ${match} is next.`, detail],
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
        key: most.player.id, player: most.player.id, look: "player", figure: `${most.active.length}`, label: most.player.club, score: 56,
        say: [
          [`${most.player.name} still has to play.`, owners],
          [`Many of us are waiting for ${most.player.name}.`, owners],
          [`${most.player.name} is still to come.`, owners],
          [`The week is not over: ${most.player.name} has not played yet.`, owners],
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
        ? `${ofUs(subs, f)} someone in the first eleven who did not play. FPL can bring in a player from the bench.`
        : "FPL can still add bonus points and make automatic substitutions.";
      return [{
        key: subs, look: "line", score: 80, label: "Waiting for FPL",
        say: [
          ["All the matches are over. The scores are not final.", detail],
          ["Nobody has won yet. FPL is still counting.", detail],
          ["The pitch is empty, and FPL has the calculator.", detail],
          ["Matches done. Now we wait for FPL.", detail],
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
          [`${time} to the deadline.`, "Transfers, captain, bench. Check all three."],
          [`${time} left to change your team.`, "After that FPL closes the door, and it does not open for friends."],
          [`The deadline is near: ${time.toLowerCase()}.`, "Set your captain before you forget."],
          [`${time} on the clock.`, `Then gameweek ${nextGameweekId} is locked.`],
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
          key: `${player.id}-${player.status}-${player.chance}`, player: player.id, look: "player" as const, figure: player.chance !== null && player.chance > 0 ? `${player.chance}%` : undefined, label: player.club,
          score: (f.live.phase === "before" ? 58 : 48) + Math.min(18, owners),
          say: [
            [`${player.name} ${status}.`, had],
            [`Check your team: ${player.name} ${status}.`, had],
            [`News about ${player.name}.`, `${player.name} ${status}. ${had}`],
            [`Is ${player.name} still in your team?`, `${player.name} ${status}. ${had}`],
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
        sides: [{ name: `With ${player.name}`, value: owners }, { name: "Without", value: without }],
        say: [
          [`We cannot agree on ${player.name}.`, `${owners} ${have} this player${when}, and ${without} ${when ? "did" : "do"} not.`],
          [`${player.name} splits the group.`, `${owners} of us with, ${without} without${when}.`],
          [`${owners} yes, ${without} no.`, `That is ${player.name} in our teams${when}.`],
          [`Half of us, more or less, ${have} ${player.name}.`, `${owners} teams with and ${without} without${when}.`],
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
            key: most.player.id, player: most.player.id, look: "number", figure: `${most.owners}/${total}`, score: 46,
            say: [
              [`Almost everybody had ${most.player.name}.`, `${most.owners} of ${total} teams in gameweek ${f.live.gameweekId}.`],
              [`${most.player.name} was in ${most.owners} of our ${total} teams.`, `No player was in more in gameweek ${f.live.gameweekId}.`],
              [`Our most popular player: ${most.player.name}.`, `In ${most.owners} of ${total} teams in gameweek ${f.live.gameweekId}.`],
              [`${most.player.name} could be our mascot.`, `${most.owners} of ${total} teams in gameweek ${f.live.gameweekId}.`],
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

// The person with the score closest to mine, among the people I play against.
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
      const others = same === 0 ? "Nobody else chose this captain." : `${same === 1 ? "1 other person" : `${same} others`} chose the same.`;
      const base = { key: `${player.id}`, player: player.id, star: f.me.entry.entryId, look: "player" as const };
      if (!f.lastMatch(player)) {
        return [{
          ...base, key: `${player.id}-waiting`, label: `Your captain, ${player.club}`, score: 78,
          say: [
            [`Your captain ${player.name} is still to come.`, others],
            [`${player.name} has your armband, and has not played yet.`, others],
            [`Everything on ${player.name}.`, `Your captain has not played yet. ${others}`],
            [`${player.name} is warming up for you.`, `The armband counts twice. ${others}`],
          ],
        }];
      }
      const isOver = f.isDone(player);
      const vice = f.me.squad.find((item) => item.pick.isViceCaptain);
      if (isOver && f.count(player, "minutes") === 0 && vice && f.live.phase !== "done") {
        const armband = `FPL gives the armband to ${vice.player.name} if ${vice.player.name} plays.`;
        return [{
          ...base, key: `${player.id}-absent`, label: matchLabel(player, f) ?? "Your captain", score: 90,
          say: [
            [`Your captain ${player.name} did not play.`, armband],
            [`${player.name} stayed on the side.`, `Your captain did not play. ${armband}`],
            [`No minutes for your captain ${player.name}.`, armband],
            [`The armband is looking for ${vice.player.name}.`, `${player.name} did not play. ${armband}`],
          ],
        }];
      }
      return [{
        ...base, figure: `${worth}`, label: matchLabel(player, f) ?? "Your captain", score: 88,
        say: [
          [`Your captain ${player.name} has ${pts(worth)}${isOver ? "" : " so far"}.`, `${player.points}, times two. ${others}`],
          [`${pts(worth)} from your captain${isOver ? "" : " so far"}.`, `${player.name} has ${player.points}, and we count it twice. ${others}`],
          [`${player.name} with your armband: ${worth}.`, `That is ${player.points}, times two. ${others}`],
          [`Your armband is worth ${worth}${isOver ? "" : " so far"}.`, `${player.points} from ${player.name}, times two. ${others}`],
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
      const others = owners === 1 ? "Nobody else plays this one." : `${owners === 2 ? "1 other person plays" : `${owners - 1} others play`} this one too.`;
      return [{
        key: best.player.id, player: best.player.id, star: f.me.entry.entryId, look: "player", figure: `${best.player.points}`, label: matchLabel(best.player, f), score: 80,
        say: [
          [`${best.player.name} is your top scorer without the armband.`, others],
          [`Thank ${best.player.name}.`, `${pts(best.player.points)} for you. ${others}`],
          [`${best.player.name} brought you ${pts(best.player.points)}.`, others],
          [`Your ${best.player.name} did the work.`, `${pts(best.player.points)}. ${others}`],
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
      const left = f.live.phase === "done" ? "" : ` You have ${me.left.length} to come, ${rival.name} has ${rival.left.length}.`;
      return [{
        key: rival.entry.entryId, star: rival.entry.entryId, look: "versus", label: "Your closest rival", score: 84,
        sides: [{ name: "You", value: me.points }, { name: rival.name, value: rival.points }],
        say: gap === 0
          ? [
              [`You and ${rival.name} are level.`, `${me.points} each.${left}`],
              [`Nothing between you and ${rival.name}.`, `Both on ${me.points}.${left}`],
              [`Same score as ${rival.name}.`, `${me.points} points each so far.${left}`],
              [`You and ${rival.name} are sharing a seat.`, `${me.points} points each.${left}`],
            ]
          : gap > 0
            ? [
                [`You are ${gap} ahead of ${rival.name}.`, `Do not look back too long.${left}`],
                [`${rival.name} is ${pts(gap)} behind you.`, `That is the closest one.${left}`],
                [`${pts(gap)} keep you above ${rival.name}.`, `Nobody is closer.${left}`],
                [`${rival.name} can see your back.`, `${pts(gap)} between you.${left}`],
              ]
            : [
                [`${rival.name} is ${pts(-gap)} ahead of you.`, `Nobody is closer.${left}`],
                [`You are ${pts(-gap)} behind ${rival.name}.`, `That is the closest one.${left}`],
                [`${pts(-gap)} to reach ${rival.name}.`, `The nearest person to you.${left}`],
                [`${rival.name} is just in front.`, `${pts(-gap)} between you.${left}`],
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
      // The highest person who is not too far away for the players I have left.
      const target = group.find((side) => side.points > me.points && side.points - me.points <= me.left.length * 5);
      if (!target || target === findRival(f, me)) return [];
      const gap = target.points - me.points;
      const place = ordinal(placeIn(group, target));
      const theirs = `${target.name} has ${target.left.length === 0 ? "nobody left" : `${target.left.length} left`}`;
      return [{
        key: target.entry.entryId, star: target.entry.entryId, look: "number", figure: `${gap}`, label: `To ${place} place`, score: 76,
        say: [
          [`You can still catch ${target.name}.`, `${pts(gap)} behind, with ${players(me.left.length)} to come. ${theirs}.`],
          [`${target.name} is not safe from you.`, `The gap is ${gap}. You have ${players(me.left.length)} left. ${theirs}.`],
          [`${place} place is ${pts(gap)} away.`, `${target.name} is there. You have ${players(me.left.length)} to come. ${theirs}.`],
          [`Look up: ${target.name} is ${gap} ahead.`, `You still have ${players(me.left.length)} to come. ${theirs}.`],
        ],
      }];
    },
  },
  {
    type: "my-left", theme: "my-left", when: ["live", "between"], mine: true,
    find: (f) => {
      const left = f.me?.left ?? [];
      if (!f.me || left.length === 0 || left.length > 6) return [];
      const names = listNames(left.map((item) => (item.times > 1 ? `${item.player.name} (captain)` : item.player.name)));
      return [{
        key: left.length, look: "line", label: "Still to come for you", score: 66, star: f.me.entry.entryId,
        say: [
          [`You have ${players(left.length)} left.`, `${names}.`],
          [`${players(left.length)} to come for you.`, `${names}.`],
          [`Your week is not over.`, `Still to play: ${names}.`],
          [`Keep watching.`, `You still have ${names}.`],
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
      const most = `${best.player.name} has ${best.player.points === benchPoints ? "all" : best.player.points} of them.`;
      const rule = team.chip === "bboost" ? "Your Bench Boost counts in FPL, but not with us." : f.live.phase === "done" ? "FPL can still bring one in as a substitution." : "They only count if FPL brings one in as a substitution.";
      return [{
        key: "bench", look: "number", figure: `${benchPoints}`, label: "Your bench", star: f.me.entry.entryId, score: 54 + Math.min(16, benchPoints),
        say: [
          [`${pts(benchPoints)} on your bench.`, `${most} ${rule}`],
          [`Your bench is awake.`, `${pts(benchPoints)}. ${most} ${rule}`],
          [`Do not look at your bench.`, `Too late: ${pts(benchPoints)}. ${most} ${rule}`],
          [`${best.player.name} is on your bench with ${best.player.points}.`, `${pts(benchPoints)} there in all. ${rule}`],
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
      const move = from === to ? `You stay ${ordinal(to)} among everyone.` : from > to ? `From ${ordinal(from)} up to ${ordinal(to)} among everyone.` : `From ${ordinal(from)} to ${ordinal(to)} among everyone.`;
      return [{
        key: f.today, look: "number", figure: `+${gained}`, label: "Your day", star: me.entry.entryId, score: 62 + Math.min(14, Math.abs(from - to) * 2),
        say: [
          [`You got ${pts(gained)} ${day}.`, move],
          [`${pts(gained)} for you ${day}.`, move],
          [`Your score grew by ${gained} ${day}.`, move],
          [`${gained} more in your bowl ${day}.`, move],
        ],
      }];
    },
  },
  {
    type: "my-only", theme: "my-player", when: ["locked"], mine: true,
    find: (f) => {
      const only = f.me?.squad.filter((item) => item.plays && f.ownersOf(item.player.id).length === 1) ?? [];
      if (!f.me || only.length === 0) return [];
      const names = listNames(only.slice(0, 3).map((item) => item.player.name));
      const one = only.length === 1;
      return [{
        key: "only", look: "line", label: "Only you", score: 72, star: f.me.entry.entryId,
        say: [
          [`Nobody else has ${names}.`, one ? "One player that is only yours." : `You have ${only.length} players that nobody else picked.`],
          [`Only you picked ${names}.`, "If it goes well, you gain on everyone."],
          [`${names}: only in your team.`, "The rest of us will be watching."],
          [`You went your own way with ${names}.`, "No other team in the group did."],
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
      const names = listNames(doubts.map((item) => item.player.name));
      const details = `${doubts.slice(0, 3).map((item) => `${item.player.name} ${tellStatus(item.player).replace(", says FPL", "")}`).join(". ")}, says FPL.`;
      return [{
        key: doubts.map((item) => `${item.player.id}${item.player.status}`).join("-"), look: "line", label: `Your team of gameweek ${f.live.gameweekId}`, score: f.live.phase === "before" ? 92 : 70, star: f.me.entry.entryId,
        say: [
          [`Check ${names} before the deadline.`, details],
          [`Your team may need a look.`, details],
          [`News about your ${doubts.length === 1 ? "player" : "players"}.`, details],
          [`Have you seen this about ${names}?`, details],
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
        key: other.entryId, look: "versus", label: "Your season", score: 78, star: undefined,
        sides: [{ name: "You", value: mine.points }, { name, value: other.points }],
        say: above
          ? [
              [`${name} is ${pts(gap)} above you in the season.`, `You are ${ordinal(mine.rank)}. That is the next one to catch.`],
              [`Next to catch: ${name}.`, `${pts(gap)} ahead of you in the season.`],
              [`${pts(gap)} to reach ${name}.`, `You are ${ordinal(mine.rank)} in the season, and ${name} is ${ordinal(other.rank)}.`],
              [`${name} is the next stop.`, `You are ${ordinal(mine.rank)} in the season, ${pts(gap)} behind.`],
            ]
          : [
              [`You lead the season by ${gap}.`, `${name} is closest.`],
              [`Everybody is chasing you.`, `${name} is ${pts(gap)} behind in the season.`],
              [`First in the season, ${gap} ahead.`, `${name} is next.`],
              [`${name} wants your seat.`, `You are ${pts(gap)} ahead at the top of the season.`],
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
        key: "form", look: "number", figure: `${difference > 0 ? "+" : "\u2212"}${Math.abs(difference)}`, label: "You against your average", score: isBest ? 82 : 60, star: me.entry.entryId,
        say: isBest
          ? [
              [`${me.points}: your best gameweek of the season.`, `Your average before was ${average}.`],
              [`Your best one yet.`, `${me.points} points. Your average before was ${average}.`],
              [`You have not scored more than ${me.points} this season.`, `The average before was ${average}.`],
              [`Frame it: ${me.points} points.`, `Your best of the season, against an average of ${average}.`],
            ]
          : difference > 0
            ? [
                [`Better than usual for you.`, `${me.points} points, against an average of ${average}.`],
                [`${difference} above your average.`, `You got ${me.points}. Your normal week is ${average}.`],
                [`A good week for you.`, `${me.points}, and your average before was ${average}.`],
                [`You can do this again.`, `${me.points} points. Your average before was ${average}.`],
              ]
            : [
                [`Not your usual week.`, `${me.points} points, against an average of ${average}. The next one starts from zero.`],
                [`${-difference} under your average.`, `You got ${me.points}. The usual is ${average}. A new week is coming.`],
                [`Your team took it easy.`, `${me.points} points. Your average before was ${average}.`],
                [`Next week, please.`, `${me.points} this time. You usually get about ${average}.`],
              ],
      }];
    },
  },
];

export const LIVE_KINDS: LiveKind[] = [...RACE, ...ON_THE_PITCH, ...CHOICES, ...NEXT, ...ME];
