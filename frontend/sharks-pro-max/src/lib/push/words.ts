import { placeIn, placesBeforeToday, type LiveFacts, type Owned, type Side } from "../live/facts";
import { dayWord, full } from "../live/kinds";
import type { LiveStory } from "../live/pick";
import { ordinal, pts as points } from "../stories/week";
import { plain, speak } from "../stories/you";
import { ABOUT_ONE_WEEK } from "./strong";

// On the page a story has a label, a picture and a table around it. On a locked
// phone there is nothing, so the words must say everything: which gameweek, how
// many points, and that a score is not final.

export interface Words {
  title: string;
  body: string;
}

type Tell = (f: LiveFacts, story: LiveStory) => [string, string] | null;

const NOT_FINAL = "Not final yet.";
const lead = (f: LiveFacts) => `gameweek ${f.live.gameweekId}`;
const mineOf = (f: LiveFacts, playerId: number) => f.me?.squad.find((item) => item.player.id === playerId);
const myPlace = (f: LiveFacts, me: Side) =>
  `You are ${ordinal(placeIn(f.everyone, me))} of ${f.everyone.length} in ${lead(f)} with ${points(me.points)}. ${NOT_FINAL}`;
const howMany = (count: number, one: string) => (count === 1 ? `1 ${one}` : `${count} ${one}s`);

// "Saka (Arsenal) is injured". Null when FPL gives no clear fact.
function injury({ player }: Owned): string | null {
  if (player.status === "i") return `${full(player)} is injured`;
  if (player.status === "s") return `${full(player)} is suspended`;
  if (player.status === "d" && player.chance !== null) return `${full(player)} has a ${player.chance}% chance to play`;
  return null;
}

const LIVE_WORDS: Record<string, Tell> = {
  "my-doubts": (f) => {
    // Only the players who counted. Nobody misses the third man on the bench.
    const found = f.me?.squad.filter((item) => item.plays && injury(item)) ?? [];
    if (found.length === 0) return null;
    const [first, ...others] = found;
    const rest = others.length > 2 ? `Also news about ${others.length} more. ` : others.map((item) => `${injury(item)}. `).join("");
    const had = found.length === 1 ? "him" : found.length === 2 ? "both" : "them";
    return [`${injury(first)}, says FPL.`, `${rest}You had ${had} in your team in ${lead(f)}. Check it before the next deadline.`];
  },

  "lead-change": (f, story) => {
    const [first] = f.race;
    const old = f.side(Number(story.id.split("-").pop()));
    if (!first || !old || !f.today) return null;
    return [
      `${first.name} are first in ${lead(f)} now, with ${points(first.points)}.`,
      `${old.name} were first when the day started, and have ${old.points}. ${NOT_FINAL}`,
    ];
  },

  "fallen-leader": (f, story) => {
    const old = story.star === null ? undefined : f.side(story.star);
    if (!old || !f.today) return null;
    return [
      `${old.name} went from 1st to ${ordinal(placeIn(f.race, old))} ${dayWord(f.today, f)}.`,
      `${old.name} have ${points(old.points)} in ${lead(f)}, and first place has ${f.race[0].points}. ${NOT_FINAL}`,
    ];
  },

  "last-man": (f) => {
    const [first, second] = f.race;
    const [last] = second.left;
    if (!last) return null;
    return [
      `${second.name} need ${points(first.points - second.points)} from ${full(last.player)} to reach first place.`,
      `He is the last player of ${second.name}${last.times > 1 ? ", and as captain he counts twice" : ""}. ${first.name} lead ${lead(f)} with ${points(first.points)}.`,
    ];
  },

  "captain-v-captain": (f) => {
    const [first, second] = f.race;
    return [
      `First place can depend on two captains: ${full(first.captain.player)} and ${full(second.captain.player)}.`,
      `${first.name} have ${points(first.points)} and the first one. ${second.name} have ${second.points} and the other. Both still have to play in ${lead(f)}.`,
    ];
  },

  goals: (f, story) => {
    const player = f.live.players.find((item) => item.id === story.players[0]);
    if (!player) return null;
    const goals = f.count(player, "goals_scored");
    const assists = f.count(player, "assists");
    const mine = mineOf(f, player.id);
    // Two goals are news for the people who have him. Three are news for all.
    if (goals < 2 || (goals === 2 && !mine)) return null;
    const teams = f.everyone.filter((side) => side.squad.some((item) => item.plays && item.player.id === player.id)).length;
    const you = !f.me ? `${howMany(teams, "team")} of ours started him.`
      : !mine ? `You do not have him, but ${howMany(teams, "team")} of ours started him.`
      : !mine.plays ? "He is on your bench."
      : mine.times > 1 ? `He is your captain, so you get ${mine.worth}.`
      : "He is in your team.";
    return [
      `${full(player)} has ${goals} goals${assists > 0 ? ` and ${howMany(assists, "assist")}` : ""} in ${lead(f)}.`,
      `That is ${points(player.points)} so far. ${you}`,
    ];
  },

  "my-passed": (f, story) => {
    // "17:my-passed:true-5-102": up or down, how many, and who is closest.
    const [isUp, count] = story.id.split(":")[2].split("-");
    // One or two places change with every goal.
    if (!f.me || !f.today || Number(count) < Math.max(3, f.everyone.length / 5)) return null;
    const day = dayWord(f.today, f);
    return [isUp === "true" ? `You went past ${count} teams ${day}.` : `${count} teams went past you ${day}.`, myPlace(f, f.me)];
  },

  "my-bench-coming": (f, story) => {
    const [comes, out] = story.players.map((id) => mineOf(f, id));
    if (!comes || !out || comes.player.points < 5) return null;
    return [
      `You can still get ${points(comes.player.points)} from your bench: ${full(comes.player)}.`,
      `${full(out.player)} did not play in ${lead(f)}. FPL makes the change when the gameweek is over.`,
    ];
  },

  "my-captain": (f) => {
    if (!f.me || !f.lastMatch(f.me.captain.player)) return null;
    const { player, worth, times } = f.me.captain;
    if (f.isDone(player) && f.count(player, "minutes") === 0) {
      const vice = f.me.squad.find((item) => item.pick.isViceCaptain);
      return vice ? [
        `Your captain ${full(player)} did not play.`,
        `Your vice-captain ${full(vice.player)} takes over in ${lead(f)}, if he plays.`,
      ] : null;
    }
    // Something in the middle is no news.
    if (times < 2 || (worth < 16 && worth > 4)) return null;
    return [
      `Your captain ${full(player)} gave you ${worth <= 4 ? "only " : ""}${points(worth)}.`,
      `He got ${player.points}, and a captain counts twice. ${myPlace(f, f.me)}`,
    ];
  },

  "my-day": (f) => {
    const before = placesBeforeToday(f);
    if (!f.me || !before || !f.today) return null;
    const from = before.get(f.me.entry.entryId)!;
    const to = placeIn(f.everyone, f.me);
    if (Math.abs(from - to) < Math.max(3, f.everyone.length / 5)) return null;
    return [
      `You went ${from > to ? "up" : "down"} from ${ordinal(from)} to ${ordinal(to)} ${dayWord(f.today, f)}.`,
      `You have ${points(f.me.points)} in ${lead(f)} so far. ${NOT_FINAL}`,
    ];
  },
};

export const HAS_OWN_WORDS = new Set(Object.keys(LIVE_WORDS));

// "this week" means nothing three days later.
export function sayWhen(text: string, gameweek: number): string {
  return text
    .replace(/\bLast week (\d+), this week (\d+)/g, "From $1 to $2 in one week")
    .replace(/\bLast week\b/g, `In gameweek ${gameweek - 1}`)
    .replace(/\bthis week's\b/g, `the gameweek ${gameweek}`)
    .replace(/\bthis week\b/g, `in gameweek ${gameweek}`)
    .replace(/\bThis week\b/g, `In gameweek ${gameweek}`)
    .replace(/\blast week\b/g, `in gameweek ${gameweek - 1}`)
    // Sentences that are fine under a picture, but strange alone.
    .replace("their season neighbours you", "you, their season neighbours,")
    .replace(/^(\d+ points better than in gameweek \d+): (.+)\.$/, (_, better, team) => `${team === "you" ? "You" : team} were ${better}.`)
    .replace(/^Before the double\. Nobody in our teams had more than (\d+) until now\./, "The old best was $1, without a captain's double.");
}

// The gap between two teams can be of one gameweek or of the season.
const ABOUT_THE_TABLE = new Set(["chasing-down", "passed-at-last"]);

// Null when the story is not clear enough on its own.
export function tellForPhone(story: LiveStory, facts: LiveFacts | null): Words | null {
  const tell = LIVE_WORDS[story.type];

  if (tell) {
    const words = facts && tell(facts, story);
    if (!words) return null;
    const [title, body] = speak(...words).map(plain);
    return { title, body };
  }

  const gameweek = Number(story.id.split(":")[0]);
  const title = sayWhen(plain(story.headline), gameweek);
  const body = sayWhen(plain(story.detail), gameweek);
  const isDated = !ABOUT_ONE_WEEK.has(story.type) || `${title} ${body}`.includes(`gameweek ${gameweek}`);
  if (!isDated) return { title, body: `${body} That was gameweek ${gameweek}.` };
  const isClear = !ABOUT_THE_TABLE.has(story.type) || /season/.test(`${title} ${body}`);
  return { title, body: isClear ? body : `${body} That is in the season table.` };
}
