import type { Fixture } from "./types";

// Shorter names, so two clubs fit next to each other on a phone.
const SHORT_NAMES: Record<string, string> = {
  "Ipswich Town": "Ipswich",
  "Manchester United": "Man Utd",
  "Manchester City": "Man City",
  "Tottenham Hotspur": "Spurs",
  "Hull City": "Hull",
  "Nottingham Forest": "Nott'm Forest",
  "Coventry City": "Coventry",
  "Crystal Palace": "Palace",
};

export const getClubName = (name: string) => SHORT_NAMES[name] ?? name;

export function getStatus(fixture: Fixture): "live" | "finished" | "upcoming" {
  if (fixture.finished || fixture.finishedProvisional) return "finished";
  return fixture.started ? "live" : "upcoming";
}

const getTime = (fixture: Fixture) =>
  fixture.kickoffTime ? new Date(fixture.kickoffTime).getTime() : Number.MAX_SAFE_INTEGER;

// Live matches first, then the next ones. When all are over, the last ones.
export function pickNextMatches(fixtures: Fixture[], count: number): Fixture[] {
  const inOrder = [...fixtures].sort((a, b) => getTime(a) - getTime(b));
  const withStatus = (status: string) => inOrder.filter((fixture) => getStatus(fixture) === status);
  const open = [...withStatus("live"), ...withStatus("upcoming")];

  return open.length > 0 ? open.slice(0, count) : withStatus("finished").reverse().slice(0, count);
}

export interface FixtureDay {
  key: string;
  label: string;
  fixtures: Fixture[];
}

export function groupByDay(fixtures: Fixture[]): FixtureDay[] {
  const days = new Map<string, FixtureDay>();

  for (const fixture of [...fixtures].sort((a, b) => getTime(a) - getTime(b))) {
    const date = fixture.kickoffTime ? new Date(fixture.kickoffTime) : null;
    const key = date?.toDateString() ?? "unknown";
    const day = days.get(key) ?? { key, label: date ? getDayLabel(date) : "Date to be confirmed", fixtures: [] };

    day.fixtures.push(fixture);
    days.set(key, day);
  }

  return Array.from(days.values());
}

function getDayLabel(date: Date): string {
  const isDaysAway = (days: number) => {
    const other = new Date();
    other.setDate(other.getDate() + days);
    return other.toDateString() === date.toDateString();
  };

  if (isDaysAway(0)) return "Today";
  if (isDaysAway(1)) return "Tomorrow";
  if (isDaysAway(-1)) return "Yesterday";

  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
