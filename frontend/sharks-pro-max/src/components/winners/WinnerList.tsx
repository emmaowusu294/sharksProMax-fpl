import Link from "next/link";
import type { GameweekWinner, MonthWinner, Winners } from "@/lib/types";
import { useMyTeam } from "@/lib/useMyTeam";
import WinnerNames from "./WinnerNames";

// Newest month first. Each month starts with its own winner, and below it are
// the gameweeks of that month.
export default function WinnerList({ winners }: { winners: Winners }) {
  const { myTeam } = useMyTeam();
  const months = Array.from(new Set(winners.gameweeks.map((week) => week.month)));

  return (
    <>
      {months.map((name) => (
        <section key={name}>
          <h2 className="text-[28px]">{name}</h2>
          <div className="mt-3 overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
            <Month month={winners.months.find((month) => month.name === name)} meId={myTeam} />
            <ul>
              {winners.gameweeks
                .filter((week) => week.month === name)
                .map((week) => (
                  <li key={week.gameweekId} className="border-t border-line">
                    <Week week={week} meId={myTeam} hasPage={winners.isCurrent} />
                  </li>
                ))}
            </ul>
          </div>
        </section>
      ))}
    </>
  );
}

function Month({ month, meId }: { month: MonthWinner | undefined; meId: number | null }) {
  if (!month) {
    return <p className="bg-lilac-deep px-5 py-3 text-[15px] font-bold">This month is not over yet.</p>;
  }

  return (
    <div className="flex items-center gap-3 bg-lilac-deep px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">
          {month.winners.length > 1 ? "Managers of the month" : "Manager of the month"}
        </p>
        <WinnerNames teams={month.winners} meId={meId} />
      </div>
      <Score points={month.points} gap={month.gap} isShared={month.winners.length > 1} />
    </div>
  );
}

interface WeekProps {
  week: GameweekWinner;
  meId: number | null;
  hasPage: boolean;
}

function Week({ week, meId, hasPage }: WeekProps) {
  const style = "flex min-h-14 items-center gap-3 px-5 py-3";
  const row = (
    <>
      <span className="w-12 shrink-0 self-start text-[15px] font-bold">
        <span className="sr-only">Gameweek {week.gameweekId}</span>
        <span aria-hidden="true">GW{week.gameweekId}</span>
      </span>

      {week.winners.length > 0 && week.points !== null ? (
        <>
          <span className="min-w-0 flex-1">
            <WinnerNames teams={week.winners} meId={meId} />
          </span>
          <Score points={week.points} gap={week.gap} isShared={week.winners.length > 1} />
        </>
      ) : (
        // We never guess a winner.
        <span className="text-[15px] text-purple-soft">
          {week.teamsIn === 0 ? "Entries not recorded" : "A score is still missing"}
        </span>
      )}
    </>
  );

  return hasPage ? (
    <Link href={`/gameweeks/${week.gameweekId}`} className={style}>
      {row}
    </Link>
  ) : (
    <div className={style}>{row}</div>
  );
}

function Score({ points, gap, isShared }: { points: number; gap: number | null; isShared: boolean }) {
  return (
    <span className="shrink-0 text-right">
      <span className="block text-2xl font-black leading-none">{points}</span>
      <span className="mt-1 block text-[13px] font-semibold">
        {isShared ? "shared" : gap === null ? "points" : `won by ${gap}`}
      </span>
    </span>
  );
}
