import type { LeaderboardEntry } from "@/lib/types";

// FPL's chip names, and what we show instead.
const CHIPS: Record<string, { label: string; title: string }> = {
  "3xc": { label: "TC", title: "Triple Captain" },
  bboost: { label: "BB", title: "Bench Boost" },
  wildcard: { label: "WC", title: "Wildcard" },
  freehit: { label: "FH", title: "Free Hit" },
};

const BADGE_STYLE =
  "inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold";

// Red means points were taken off. Grey means the score did not change.
const RED = "bg-danger/10 text-danger";
const GREY = "bg-line text-ink-muted";

type ScoreBadgesProps = Pick<LeaderboardEntry, "chipUsed" | "transferCost">;

export default function ScoreBadges({
  chipUsed,
  transferCost,
}: ScoreBadgesProps) {
  const chip = chipUsed ? CHIPS[chipUsed] : undefined;
  const changesScore = chipUsed === "3xc" || chipUsed === "bboost";

  return (
    <>
      {chip && (
        <span
          className={`${BADGE_STYLE} ${changesScore ? RED : GREY}`}
          title={chip.title}
        >
          {chip.label}
        </span>
      )}

      {/* Shows the real points lost, such as -4 or -8. */}
      {transferCost ? (
        <span className={`${BADGE_STYLE} ${RED}`} title="Points lost on transfers">
          -{transferCost}
        </span>
      ) : null}
    </>
  );
}
