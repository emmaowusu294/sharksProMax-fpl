export function GameweekCardSkeleton() {
  return <div className="skeleton h-20 rounded-2xl" />;
}

// Grey placeholder with the same rough height as the home leaderboard,
// so the page does not jump when the real one arrives.
export function LeaderboardSkeleton() {
  return <div className="skeleton h-[480px] rounded-[28px]" />;
}
