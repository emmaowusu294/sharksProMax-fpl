import type { Winners } from "@/lib/types";
import { useMyTeam } from "@/lib/useMyTeam";
import WinnerNames from "./WinnerNames";

// More names than this would be a list of almost everybody.
const MANY = 3;

export default function MostWins({ winners }: { winners: Winners }) {
  const { myTeam } = useMyTeam();
  const { mostWins, mostWinsCount } = winners;

  if (mostWinsCount === 0) return null;

  const wins = mostWinsCount === 1 ? "win" : "wins";

  return (
    <section className="flex items-center gap-5 rounded-[4px_36px_4px_4px] bg-green px-5 py-5">
      <p className="shrink-0 text-center">
        <span className="block text-[64px] font-black leading-[0.9] tracking-tight">{mostWinsCount}</span>
        <span className="text-[15px] font-bold">{wins}</span>
      </p>
      <div className="min-w-0 flex-1">
        <h2 className="text-[15px] font-bold [font-stretch:100%] [letter-spacing:0]">Most wins</h2>
        {mostWins.length > MANY ? (
          <p className="text-2xl font-black leading-tight">{mostWins.length} teams are level</p>
        ) : (
          <WinnerNames teams={mostWins} meId={myTeam} isBig />
        )}
      </div>
    </section>
  );
}
