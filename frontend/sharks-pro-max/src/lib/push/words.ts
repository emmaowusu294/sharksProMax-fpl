import { placeIn, placesBeforeToday, type LiveFacts, type Owned, type Side } from "../live/facts";
import { dayWord, full } from "../live/kinds";
import type { LiveStory } from "../live/pick";
import { ordinal, pts as points } from "../stories/week";
import { plain, speak } from "../stories/you";
import { ABOUT_ONE_WEEK } from "./strong";

// On the page a story has a label, a picture and a table around it. On a locked
// phone there is nothing, so the words must say everything: which gameweek, how
// many points, and that a score is not final.
//
// A closed Samsung shows about 14 letters of the title and two lines of text. So
// the title is only a short name, and the first sentence of the text has the full
// fact. Live news is even shorter: the fact is in the first 55 letters, it does not
// say the title again, and the API writes "Not final, 15:20." at the end.
export const LONGEST_TITLE = 14;

const TITLES: Record<string, string> = {
  "sold-scored": "Sold too soon", "signing-hit": "Great signing", "passed-on": "Lost and found",
  "transfer-cost-place": "Costly moves", "one-swap-away": "So close!", "bench-place": "Bench trouble",
  "big-one-on-bench": "On the bench", "wrong-captain": "Wrong captain", "bold-right": "Bold and right",
  "bold-wrong": "Bold but wrong", "season-high": "Season record", "my-form": "Your form", "big-jump": "Big jump",
  "first-over": "New high score", "big-week-over-neighbour": "A big win", "last-day-hero": "Last-day hero",
  "club-feast": "Club feast", "run-ended": "Run is over", "hat-trick": "Hat-trick!", "season-haul": "Player record",
  ignored: "We missed him", "new-season-leader": "Season leader", "season-gap-closing": "Title race",
  "passed-at-last": "Passed at last", "chasing-down": "The chase", "best-then-worst": "Up and down",
  "hot-armband": "Hot captains", "scoring-run": "On fire!", "got-away": "He got away", "month-over": "Month is over",
  "month-last-chance": "Last chance",
};
export const HAS_TITLE = new Set(Object.keys(TITLES));

export interface Words {
  title: string;
  body: string;
  // The same fact without the title, for when it is the second thing in a message.
  alone?: string;
}

type Tell = (f: LiveFacts, story: LiveStory) => [title: string, body: string, alone?: string] | null;

// The only story about me that is not nice. Something else may come before it.
export const QUIET_CAPTAIN = "Quiet captain";
const lead = (f: LiveFacts) => `gameweek ${f.live.gameweekId}`;
const mineOf = (f: LiveFacts, playerId: number) => f.me?.squad.find((item) => item.player.id === playerId);
// My place is among the teams that are in, or among everybody when I am not.
const groupOf = (f: LiveFacts, me: Side) => (f.race.includes(me) ? f.race : f.everyone);
const myPlace = (f: LiveFacts, me: Side) =>
  `You are ${ordinal(placeIn(groupOf(f, me), me))} of ${groupOf(f, me).length} with ${me.points}.`;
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
    const title = first.player.status === "i" ? "Injury news" : first.player.status === "s" ? "Suspended" : "Injury doubt";
    return [title, `${injury(first)}, says FPL. ${rest}You had ${had} in your team in ${lead(f)}. Check it before the next deadline.`];
  },

  "lead-change": (f, story) => {
    const [first] = f.race;
    const old = f.side(Number(story.id.split("-").pop()));
    if (!first || !old || !f.today) return null;
    const rest = `and ${old.name} have ${old.points}.`;
    return ["New leader", `${first.name} have ${points(first.points)}, ${rest}`, `${first.name} lead with ${first.points}, ${rest}`];
  },

  "fallen-leader": (f, story) => {
    const old = story.star === null ? undefined : f.side(story.star);
    if (!old || !f.today) return null;
    return [
      "Leader fell",
      `${old.name} went from 1st to ${ordinal(placeIn(f.race, old))} ${dayWord(f.today, f)}, with ${old.points}. First place has ${f.race[0].points}.`,
    ];
  },

  "last-man": (f) => {
    const [first, second] = f.race;
    const [last] = second.left;
    if (!last) return null;
    return [
      "One man left",
      `${second.name} need ${first.points - second.points} from ${full(last.player)} to reach 1st. ${first.name} lead with ${first.points}.${last.times > 1 ? " He is captain, so he counts twice." : ""}`,
    ];
  },

  "captain-v-captain": (f) => {
    const [first, second] = f.race;
    return [
      "Captains' duel",
      `${full(first.captain.player)} against ${full(second.captain.player)}, for first place. ${first.name} have ${first.points} and the first one. ${second.name} have ${second.points} and the other.`,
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
    const did = assists > 0 ? `${goals} goals, ${howMany(assists, "assist")}` : `${goals} goals`;
    return [
      goals === 2 ? "Two goals!" : goals === 3 ? "Hat-trick!" : `${goals} goals!`,
      `${full(player)} has ${did} and ${points(player.points)}. ${you}`,
    ];
  },

  "my-bench-coming": (f, story) => {
    const [comes, out] = story.players.map((id) => mineOf(f, id));
    if (!comes || !out || comes.player.points < 5) return null;
    return [
      "Bench points",
      `${points(comes.player.points)} can come from ${full(comes.player)}, on your bench. ${full(out.player)} did not play.`,
    ];
  },

  "my-captain": (f) => {
    if (!f.me || !f.lastMatch(f.me.captain.player)) return null;
    const { player, worth, times } = f.me.captain;
    if (f.isDone(player) && f.count(player, "minutes") === 0) {
      const vice = f.me.squad.find((item) => item.pick.isViceCaptain);
      return vice ? [
        "Captain is out",
        `${full(player)} did not play. Your vice-captain ${full(vice.player)} takes over, if he plays.`,
        `Your captain ${full(player)} did not play. Your vice-captain ${full(vice.player)} takes over, if he plays.`,
      ] : null;
    }
    // Something in the middle is no news.
    if (times < 2 || (worth < 16 && worth > 4)) return null;
    const fact = `${full(player)} gave you ${worth <= 4 ? "only " : ""}${points(worth)}. ${myPlace(f, f.me)}`;
    return [worth <= 4 ? QUIET_CAPTAIN : "Super captain", fact, `Your captain ${fact}`];
  },

  "my-day": (f) => {
    const { me } = f;
    if (!me || !placesBeforeToday(f) || !f.today) return null;
    const group = groupOf(f, me);
    const from = 1 + group.filter((side) => side.team.pointsBeforeToday! > me.team.pointsBeforeToday!).length;
    const to = placeIn(group, me);
    if (Math.abs(from - to) < Math.max(3, group.length / 5)) return null;
    const fact = `from ${ordinal(from)} to ${ordinal(to)} ${dayWord(f.today, f)}. You have ${points(me.points)}.`;
    return [from > to ? "You climbed!" : "You dropped", `F${fact.slice(1)}`, `You went ${from > to ? "up" : "down"} ${fact}`];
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
    const [title, body, alone] = words.map((text) => text && plain(speak(text)[0]));
    return { title: title!, body: body!, ...(alone && { alone }) };
  }

  const title = TITLES[story.type];
  if (!title) return null;
  const gameweek = Number(story.id.split(":")[0]);
  const fact = sayWhen(plain(story.headline), gameweek);
  // The first sentence must already say which gameweek, or that it is the season.
  const when = ABOUT_ONE_WEEK.has(story.type) && !fact.includes(`gameweek ${gameweek}`) ? `Gameweek ${gameweek}: `
    : ABOUT_THE_TABLE.has(story.type) && !/season/.test(fact) ? "Season table: " : "";
  return { title, body: `${when}${fact} ${sayWhen(plain(story.detail), gameweek)}` };
}
