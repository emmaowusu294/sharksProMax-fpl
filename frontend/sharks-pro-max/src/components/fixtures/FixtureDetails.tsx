import { getClubName, getStatus } from "@/lib/fixtures";
import { formatTime } from "@/lib/scores";
import type { Fixture, FixtureEvent } from "@/lib/types";
import { MatchScore } from "./FixtureRow";

const SECTIONS: { type: FixtureEvent["type"]; title: string }[] = [
  { type: "goal", title: "Goals" },
  { type: "own_goal", title: "Own goals" },
  { type: "assist", title: "Assists" },
];

// Goals and assists of one match, as text.
export default function FixtureDetails({ fixture }: { fixture: Fixture }) {
  const status = getStatus(fixture);
  const sections = SECTIONS.map((section) => ({
    ...section,
    events: fixture.events.filter((event) => event.type === section.type),
  })).filter((section) => section.events.length > 0);

  return (
    <>
      <p className="pr-8 text-[15px] text-purple-soft">
        Gameweek {fixture.gameweek}
        {fixture.kickoffTime && `, ${formatTime(fixture.kickoffTime)}`}
      </p>
      <h2 className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-xl">
        <span className="text-right">{getClubName(fixture.homeTeamName)}</span>
        <MatchScore fixture={fixture} large />
        <span>{getClubName(fixture.awayTeamName)}</span>
      </h2>
      <p className="mt-2 text-center font-semibold">
        {status === "live" ? `Live, ${fixture.minutes} minutes` : status === "finished" ? "Full time" : "Not started"}
      </p>

      {sections.map((section) => (
        <section key={section.type} className="mt-5">
          <h3 className="font-extrabold">{section.title}</h3>
          <ul className="mt-1">
            {countPlayers(section.events).map(({ event, count }) => (
              <li key={event.playerId} className="flex justify-between gap-4 border-t border-line py-2.5">
                <span className="font-semibold">
                  {event.playerName}
                  {count > 1 && ` \u00d7${count}`}
                </span>
                <span className="text-purple-soft">
                  {getClubName(event.teamId === fixture.homeTeamId ? fixture.homeTeamName : fixture.awayTeamName)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {sections.length === 0 && (
        <p className="mt-5 text-center">
          {status === "upcoming" ? "Goals and assists will show here." : "No goals."}
        </p>
      )}
    </>
  );
}

// Two goals by one player arrive as two events. We show them on one line.
function countPlayers(events: FixtureEvent[]) {
  return events
    .filter((event, index) => events.findIndex((other) => other.playerId === event.playerId) === index)
    .map((event) => ({
      event,
      count: events.filter((other) => other.playerId === event.playerId).length,
    }));
}
