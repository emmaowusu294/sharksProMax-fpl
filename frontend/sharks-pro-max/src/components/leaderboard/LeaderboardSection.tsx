import Link from "next/link";
import type { GameweekLeaderboard } from "@/lib/types";
import GameweekBoard from "./GameweekBoard";

// The leaderboard card on the home page.
export default function LeaderboardSection({
  leaderboard,
}: {
  leaderboard: GameweekLeaderboard;
}) {
  return (
    <section className="rounded-[28px] border border-line bg-bg-surface p-5 sm:p-8">
      <p className="eyebrow text-cyan">
        Latest result · GW {leaderboard.gameweekId}
      </p>

      <h2 className="font-display mb-5 mt-2 text-2xl font-bold text-ink sm:text-3xl">
        Leaderboard 🏆
      </h2>

      <GameweekBoard board={leaderboard} limit={5} />

      <Link
        href="/table"
        className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-cyan"
      >
        View full table →
      </Link>
    </section>
  );
}
