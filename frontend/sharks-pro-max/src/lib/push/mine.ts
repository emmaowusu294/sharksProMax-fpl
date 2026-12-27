import { dayOf, placeIn, type LiveFacts, type Side } from "../live/facts";
import { full } from "../live/kinds";
import { ordinal, pts as points } from "../stories/week";
import { plain } from "../stories/you";

// Messages about me that are not on the Stories page: who went past whom, and
// where I stand. The API writes "Not final, 15:20." at the end of each.

export interface MyNews {
  id: string;
  type: "my-passed" | "passed-me" | "my-morning" | "my-place" | "my-first";
  title: string;
  body: string;
  // The same fact without the title, for when it is the second thing in a message.
  alone: string;
  // What comes after the names of other rivals. The API puts those in between.
  end?: string;
  // The other team, when one went past the other.
  rival: string | null;
  // The page that opens after a tap.
  url: string;
}

const nameOf = (side: Side) => plain(side.entry.teamName);
// "Blue F.C." has a full stop already.
const endSentence = (text: string) => (text.endsWith(".") ? text : `${text}.`);

// Why they went past me, but only when it is clear: one player gave them much more
// today than he gave me, and without him they would still be behind.
export function findReason(f: LiveFacts, me: Side, rival: Side): string | null {
  const gap = rival.points - me.points;
  const gains = rival.squad
    .filter((item) => item.plays && isOnlyToday(f, item))
    .map((item) => ({ item, gain: item.worth - (me.squad.find((x) => x.player.id === item.player.id)?.worth ?? 0) }))
    .sort((a, b) => b.gain - a.gain);
  const [first, second] = gains;
  if (!first || first.gain < 8 || first.gain <= gap || (second && first.gain - second.gain < 3)) return null;
  const { player, times, worth } = first.item;
  return `${times > 1 ? "Their captain " : ""}${full(player)} got ${worth}${times > 1 ? "" : " for them"}.`;
}

// All his points are from today. In a double gameweek that is not always so.
function isOnlyToday(f: LiveFacts, { player }: Side["squad"][number]): boolean {
  const started = f.live.matches.filter((match) =>
    match.state !== "waiting" && (match.home === player.club || match.away === player.club));
  return started.length === 1 && dayOf(started[0].kickoffTime ?? "") === f.today;
}

// Everybody who is on the other side of me now than when the day started. Both of
// us must be in. The API only believes it when the next check says the same.
export function findRivals(f: LiveFacts): MyNews[] {
  const { me } = f;
  if (!me?.entry.isIn || !f.live.board.hasEntries || f.today !== new Date(f.now).toISOString().slice(0, 10)) return [];
  const mine = me.team.pointsBeforeToday;
  if (mine === null) return [];

  const place = `You are ${ordinal(placeIn(f.race, me))} of ${f.race.length}.`;

  return f.race
    .filter((side) => side !== me && side.team.pointsBeforeToday !== null)
    // The closest one first.
    .sort((a, b) => Math.abs(a.points - me.points) - Math.abs(b.points - me.points))
    .flatMap((side): MyNews[] => {
      const before = side.team.pointsBeforeToday!;
      const isUp = before > mine && side.points < me.points;
      const isDown = before < mine && side.points > me.points;
      if (!isUp && !isDown) return [];
      const type = isUp ? "my-passed" : "passed-me";
      const reason = isDown ? findReason(f, me, side) : null;
      const scores = isUp ? `${me.points} to ${side.points}.` : `${side.points} to ${me.points}.`;
      return [{
        // With the day, because tomorrow it can happen again.
        id: `${f.live.gameweekId}:${type}:${f.today}-${side.entry.entryId}`,
        type,
        title: isUp ? "You went past" : "Went past you",
        body: `${nameOf(side)}, ${scores}`,
        alone: isUp ? `You went past ${nameOf(side)}, ${scores}` : `${nameOf(side)} went past you, ${scores}`,
        end: reason ? `${reason} ${place}` : place,
        rival: nameOf(side),
        url: "/table",
      }];
    });
}

const howFar = (count: number) => (count === 0 ? "level with you" : `${Math.abs(count)} ${count > 0 ? "ahead" : "behind"}`);

// Somebody who is not in still has a place among everybody.
function findPlace(f: LiveFacts) {
  const { me } = f;
  if (!me || !f.hasStarted) return null;
  const group = f.race.includes(me) ? f.race : f.everyone;
  const others = group.filter((side) => side !== me);
  const above = others.filter((side) => side.points > me.points).pop();
  return { me, place: placeIn(group, me), next: above ?? others[0] as Side | undefined };
}

// My place, the team next to me, and how many of my players are left. It comes in
// the morning of a match day, and sometimes after the last match.
export function findStanding(f: LiveFacts, type: "my-morning" | "my-place"): MyNews[] {
  const found = findPlace(f);
  if (!found) return [];
  const { me, place, next } = found;
  const left = me.left.length;
  const players = left === 0 ? "none of your players are left" : left === 1 ? "1 of your players is left" : `${left} of your players are left`;
  const rest = next ? `${nameOf(next)} are ${howFar(next.points - me.points)}, and ${players}.` : `${players[0].toUpperCase()}${players.slice(1)}.`;

  return [{
    id: `${f.live.gameweekId}:${type}:${new Date(f.now).toISOString().slice(0, 10)}`,
    type,
    title: `You are ${ordinal(place)}`,
    body: `${points(me.points)}. ${rest}`,
    alone: `You are ${ordinal(place)} with ${points(me.points)}. ${rest}`,
    rival: null,
    url: "/",
  }];
}

// After the last match of the day: nothing is better than this.
export function findFirst(f: LiveFacts): MyNews[] {
  const found = findPlace(f);
  if (!found || found.place > 1 || !found.me.entry.isIn) return [];
  const { me, next } = found;
  const fact = `${points(me.points)}${!next ? "" : next.points === me.points ? `, level with ${nameOf(next)}` : `, ${me.points - next.points} ahead of ${nameOf(next)}`}`;

  return [{
    id: `${f.live.gameweekId}:my-first:${new Date(f.now).toISOString().slice(0, 10)}`,
    type: "my-first",
    title: "1st today!",
    body: endSentence(fact),
    alone: endSentence(`You are 1st with ${fact}`),
    rival: null,
    url: "/",
  }];
}
