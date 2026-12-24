import { getMonthLeaderboard } from "@/lib/api";
import { makeMonthFlyer, whyNoMonthFlyer } from "@/lib/flyers/facts";
import type { PeriodLeaderboard } from "@/lib/types";
import FlyerButton from "./FlyerButton";

interface MonthFlyerProps {
  board: PeriodLeaderboard;
  // Gets the newest table, so the page shows the same numbers as the flyer.
  onNewer: (board: PeriodLeaderboard) => void;
}

// The flyer of the manager of the month, or why there is none yet.
export default function MonthFlyer({ board, onNewer }: MonthFlyerProps) {
  const why = whyNoMonthFlyer(board);

  if (why) {
    return <p className="text-[15px] text-purple-soft">{why}</p>;
  }

  async function load() {
    const newest = await getMonthLeaderboard(board.title);
    onNewer(newest);
    return makeMonthFlyer(newest);
  }

  return (
    <div>
      <FlyerButton
        key={board.title}
        label="Manager of the month flyer"
        className="btn-secondary w-full"
        fileName={`${board.title.toLowerCase()}-manager-of-the-month`}
        load={load}
      />
    </div>
  );
}
