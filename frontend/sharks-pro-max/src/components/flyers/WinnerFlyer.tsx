import { getGameweekLeaderboard } from "@/lib/api";
import { makeWinnerFlyer } from "@/lib/flyers/facts";
import type { GameweekLeaderboard } from "@/lib/types";
import FlyerButton from "./FlyerButton";

interface WinnerFlyerProps {
  gameweek: number;
  className: string;
  // Gets the newest table, so the page shows the same numbers as the flyer.
  onNewer: (board: GameweekLeaderboard) => void;
  question?: string;
}

export default function WinnerFlyer({ gameweek, className, onNewer, question }: WinnerFlyerProps) {
  async function load() {
    const board = await getGameweekLeaderboard(gameweek);
    onNewer(board);
    return makeWinnerFlyer(board);
  }

  return (
    <FlyerButton
      key={gameweek}
      label="Winner flyer"
      className={className}
      fileName={`gameweek-${gameweek}-winner`}
      load={load}
      question={question}
    />
  );
}
