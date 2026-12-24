import { formatDeadline } from "./scores";
import { isolate } from "./stories/you";
import type { EntryList, NextEntries } from "./types";

// Can people still ask to be added?
export const getListState = (next: NextEntries, now: number): "open" | "closed" =>
  next.deadline !== null && Date.parse(next.deadline) > now ? "open" : "closed";

// The list an admin pastes into WhatsApp: the same look as in the old version
// of the website, with team names only.
export function makeEntriesText(list: EntryList): string {
  const teams = list.people
    .filter((person) => person.isIn)
    .map((person) => person.teamName)
    .sort((a, b) => a.localeCompare(b));

  const lines = [
    `🦈 SHARKS PRO MAX — GAMEWEEK ${list.gameweekId}`,
    "",
    "🏆 Participants",
    "",
    ...teams.map((team, index) => `${index + 1}. ${isolate(team)} ✅`),
    "",
    `${teams.length} ${teams.length === 1 ? "team is" : "teams are"} in for this gameweek.`,
  ];

  if (!list.isAfterDeadline) {
    lines.push(`Deadline: ${formatDeadline(list.deadline)}`);
  }

  return lines.join("\n");
}
