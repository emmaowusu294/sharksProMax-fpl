import { chooseWords } from "../live/pick";
import { signed } from "../scores";
import { listNames, unitOf } from "../stories/week";
import { markTeam, speak } from "../stories/you";
import type { Owners, Team, TeamPlayer } from "../types";
import { countPoints, isOnBench, sumPitch } from "./team";

// Stories that you can see on a pitch. Every number comes from the players of
// one team in one gameweek. The headline says it in plain words, and a joke, if
// there is one, goes in the detail.

export interface PitchStory {
  id: string;
  type: string;
  headline: string;
  detail: string;
  figure: string;
  unit: string;
  // The players it is about. They stand out on the pitch.
  players: number[];
}

interface Facts {
  team: Team;
  // The name with its marks, see stories/you.ts.
  name: string;
  isFinal: boolean;
  // " so far" while the points can still change.
  soFar: string;
  // The 11 on the pitch who count, best first.
  counted: TeamPlayer[];
  // null when we do not know who else had these players.
  owners: Owners | null;
}

interface Draft {
  figure: string;
  unit: string;
  players: TeamPlayer[];
  say: [headline: string, detail: string][];
}

const sum = (list: number[]) => list.reduce((total, value) => total + value, 0);
// "Saka (Arsenal)": so everybody knows who that is.
const full = ({ name, club }: TeamPlayer) => (club ? `${name} (${club})` : name);
const points = (count: number) => `${signed(count)} ${unitOf(count)}`;

const KINDS: Record<string, (facts: Facts) => Draft | null> = { best, club, captain, only, defence, everyone, bench };

export function findPitchStories(team: Team, gameweek: number, isFinal: boolean, owners: Owners | null): PitchStory[] {
  const facts: Facts = {
    team, isFinal, owners,
    name: markTeam(team.teamName),
    soFar: isFinal ? "" : " so far",
    counted: team.players.filter((player) => player.times > 0).sort((a, b) => b.points - a.points || a.position - b.position),
  };

  return Object.entries(KINDS).flatMap(([kind, find]) => {
    const draft = find(facts);
    if (!draft) return [];

    const type = `pitch-${kind}`;
    const id = `${gameweek}:${type}:${team.entryId}`;
    const [headline, detail] = speak(...draft.say[chooseWords(id, draft.say.length)]);
    return [{ id, type, headline, detail, figure: draft.figure, unit: draft.unit, players: draft.players.map((player) => player.id) }];
  });
}

// For the tests: every wording and not only the chosen one.
export const listDrafts = (facts: Facts) => Object.entries(KINDS).map(([kind, find]) => ({ kind, draft: find(facts) }));

// The best player of the team, or two or three who share it. The captain counts
// twice here, because the pitch below the story shows it like that.
function best({ name, soFar, counted }: Facts): Draft | null {
  const most = Math.max(0, ...counted.map(countPoints));
  const group = counted.filter((player) => countPoints(player) === most);
  if (most < 5 || group.length > 3) return null;

  const base = { figure: signed(most), unit: unitOf(most), players: group };

  if (group.length > 1) {
    const names = listNames(group.map(full));
    const each = `${points(most)} each${group.some((player) => player.times === 2) ? " with the captain doubled" : ""}`;
    return {
      ...base,
      unit: `${unitOf(most)} each`,
      say: [
        [`${names} were the best players of ${name}.`, `${each}${soFar}.`],
        [`The best players of ${name}${soFar}: ${names}.`, `${each}. They had to share the big chair.`],
        [`${names} had ${each} for ${name}.`, `No teammate had more${soFar}.`],
        [`${name} had ${group.length} best players: ${names}.`, `${each}${soFar}. Good friends share.`],
      ],
    };
  }

  const [player] = group;
  const twice = player.times === 2 ? " as captain" : "";
  return {
    ...base,
    say: [
      [`${full(player)} was the best player of ${name}.`, `${points(most)}${twice}${soFar}.`],
      [`The best player of ${name}${soFar}: ${full(player)}.`, `${points(most)}${twice}. The rest carried the water.`],
      [`${full(player)} had ${points(most)}${twice} for ${name}.`, `No teammate had more${soFar}. That one gets the big piece of chicken.`],
      [`Nobody did more for ${name} than ${full(player)}.`, `${points(most)}${twice}${soFar}.`],
    ],
  };
}

// The club that brought the most points, with at least two players who have some.
function club({ name, soFar, counted }: Facts): Draft | null {
  const clubs = Array.from(new Set(counted.map((player) => player.club)))
    .filter(Boolean)
    .map((title) => {
      const players = counted.filter((player) => player.club === title && player.points !== 0).sort((a, b) => countPoints(b) - countPoints(a));
      return { title, players, total: sum(players.map(countPoints)) };
    })
    .sort((a, b) => b.total - a.total);
  const [first, second] = clubs;
  if (!first || first.players.length < 2 || first.total < 14 || first.total === second?.total) return null;

  const { title, players, total } = first;
  const list = `${listNames(players.map((player) => `${player.name} ${signed(countPoints(player))}${player.times === 2 ? " as captain" : ""}`))}.`;
  return {
    figure: `${total}`, unit: `points from ${title}`, players,
    say: [
      [`${title} gave ${name} ${total} points${soFar}.`, `${players.length} players did it. ${list}`],
      [`${total} points for ${name} came from ${title}.`, `${list} No other club gave them more${soFar}.`],
      [`The best club for ${name}${soFar}: ${title}, with ${total} points.`, list],
      [`${name} got ${total} points from ${title} players.`, `${list} Somebody send that club a thank-you card.`],
    ],
  };
}

// The captain had the most points of all 15, so no other choice was better.
function captain({ name, soFar, team }: Facts): Draft | null {
  const player = team.players.find((item) => item.isCaptain && item.times === 2);
  if (!player || player.points < 6 || team.players.some((item) => item.points > player.points)) return null;

  const twice = `${points(player.points)}, counted twice`;
  return {
    figure: `${player.points * 2}`, unit: "points as captain", players: [player],
    say: [
      [`${name} picked the perfect captain: ${full(player)}.`, `${twice}. Nobody in the team had more${soFar}.`],
      [`${full(player)} was the right captain for ${name}.`, `${player.points * 2} points as captain${soFar}. No teammate had more.`],
      [`No other captain was better for ${name} than ${full(player)}.`, `${twice}${soFar}. The head and the heart agreed.`],
      [`${full(player)} had ${player.points * 2} points as captain of ${name}.`, `Nobody in the team had more${soFar}. They saw it coming.`],
    ],
  };
}

// The best player that no other team of ours had, not even on the bench.
function only({ name, isFinal, soFar, counted, owners }: Facts): Draft | null {
  if (!owners || owners.teamCount < 3) return null;
  const player = counted.find((item) => owners.owners[item.id] === 1);
  if (!player || player.points < 4) return null;
  // A captain counts twice, on the pitch and here.
  const worth = countPoints(player);
  const got = `${points(worth)}${player.times === 2 ? " as captain" : ""}`;

  const [have, has] = isFinal ? ["had", "had"] : ["have", "has"];
  const others = owners.teamCount - 1;
  return {
    figure: `${worth}`, unit: unitOf(worth), players: [player],
    say: [
      [`Only ${name} ${have} ${full(player)}.`, `${got}${soFar}, and the other ${others} teams got none of them.`],
      [`${full(player)} ${has} ${got}, and only ${name} ${have} this player.`, `None of the other ${others} teams ${isFinal ? "did" : "do"}. A good secret.`],
      [`Nobody else ${have === "had" ? "had" : "has"} ${full(player)}, only ${name}.`, `${got}${soFar}. Secret recipe.`],
      [`${name} ${have} a player that no other team ${has}: ${full(player)}.`, `${got}${soFar}. They kept very quiet about it.`],
    ],
  };
}

// At least three of the goalkeeper and the defenders kept a clean sheet. Only
// when the match is over: before that, one goal takes it away.
function defence({ name, soFar, counted }: Facts): Draft | null {
  const players = counted.filter((player) =>
    (player.role === 1 || player.role === 2) &&
    player.matches.some((match) => match.state === "over" && match.reasons.some((reason) => reason.name === "clean_sheets")));
  if (players.length < 3) return null;

  const count = players.length;
  const total = sum(players.map(countPoints));
  const from = Array.from(new Set(players.map((player) => player.club))).filter(Boolean).sort();
  const clubs = from.length > 0 ? `They play for ${listNames(from)}. ` : "";
  return {
    figure: `${count}`, unit: "players with a clean sheet", players,
    say: [
      [`${count} players in the defence of ${name} kept a clean sheet.`, `${clubs}Together that is ${points(total)}${soFar}.`],
      [`A strong defence for ${name}: ${count} players with a clean sheet.`, `${points(total)} from those ${count}${soFar}. The gate stayed locked.`],
      [`${name} got ${count} clean sheets from the goalkeeper and defenders.`, `${clubs}${points(total)} together${soFar}.`],
      [`The defence of ${name} did its job: ${count} clean sheets.`, `${points(total)} together${soFar}. No visitors allowed.`],
    ],
  };
}

// All 11 who started brought points. A substitute who came in did not start.
function everyone({ name, isFinal, team, counted }: Facts): Draft | null {
  // As the pitch shows them, with the captain counted twice.
  const lowest = Math.min(...counted.map(countPoints));
  if (!isFinal || team.subs.length > 0 || counted.length !== 11 || lowest < 1) return null;

  const highest = Math.max(...counted.map(countPoints));
  return {
    figure: "11", unit: "of 11 players got points", players: [],
    say: [
      [`Every starter of ${name} got points.`, `All 11 of them, and the lowest had ${lowest}.`],
      [`${name} got points from all 11 players.`, `Between ${lowest} and ${highest} each. Everybody brought something to the pot.`],
      [`All 11 players of ${name} got points.`, `Not one zero in the team. The lowest had ${lowest}.`],
      [`No zeros for ${name}: all 11 players got points.`, `The best had ${highest}, and the lowest had ${lowest}. Nobody came with empty hands.`],
    ],
  };
}

// A better eleven was possible with the players on the bench. The captain stays.
function bench({ name, isFinal, team }: Facts): Draft | null {
  // With Bench Boost the bench did play in FPL, so that is another story.
  if (!isFinal || team.chip === "bboost") return null;
  const better = findBetterTeam(team);
  if (!better || better.gain < 4) return null;

  const { gain, players } = better;
  const names = listNames(players.map(full));
  const score = signed((team.sharksPoints ?? 0) + gain);
  return {
    figure: `+${gain}`, unit: "points with the bench", players,
    say: [
      [`The bench of ${name} could have given ${gain} more points.`, `With ${names} in the team, the score would have been ${score}.`],
      [`${gain} more points were possible for ${name}.`, `They sat on the bench with ${names}. The score would have been ${score}.`],
      [`${names} could have helped ${name}.`, `With the best 11 players, the score would have been ${score}. That is ${gain} more. We move.`],
      [`${name} had a good bench, but a bench does not count.`, `${names} would have added ${gain} points. We move.`],
    ],
  };
}

// The best 11 that FPL allows: 1 goalkeeper, at least 3 defenders, 2
// midfielders and 1 forward. "players" are the ones who come in.
export function findBetterTeam(team: Team): { gain: number; players: TeamPlayer[] } | null {
  const isKnown = team.players.length === 15 && team.players.every((player) => player.role > 0);
  if (!isKnown) return null;

  // Who counts twice must stay. With the same points, who played stays.
  const [keepers, ...lines] = [1, 2, 3, 4].map((role) =>
    team.players
      .filter((player) => player.role === role)
      .sort((a, b) => b.times === 2 ? 1 : a.times === 2 ? -1 : b.points - a.points || a.position - b.position));

  let found = { gain: 0, players: [] as TeamPlayer[] };
  for (let defenders = 3; defenders <= 5; defenders++) {
    for (let midfielders = 2; midfielders <= 5; midfielders++) {
      const forwards = 10 - defenders - midfielders;
      if (forwards < 1 || forwards > 3) continue;

      const counts = [defenders, midfielders, forwards];
      if (lines.some((line, index) => line.length < counts[index])) continue;

      const eleven = [keepers[0], ...lines.flatMap((line, index) => line.slice(0, counts[index]))];
      const players = eleven.filter(isOnBench);
      const gain = sum(eleven.map((player) => player.points * Math.max(1, player.times))) - sumPitch(team);
      const isBetter = gain > found.gain || (gain === found.gain && players.length < found.players.length);
      if (isBetter) found = { gain, players };
    }
  }

  found.players.sort((a, b) => b.points - a.points);
  return found;
}
