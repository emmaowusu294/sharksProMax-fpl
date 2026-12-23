import type { LeaderboardEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

// FPL's chip names, and what we show instead.
const CHIPS: Record<string, { label: string; title: string }> = {
  "3xc": { label: "TC", title: "Triple Captain" },
  bboost: { label: "BB", title: "Bench Boost" },
  wildcard: { label: "WC", title: "Wildcard" },
  freehit: { label: "FH", title: "Free Hit" },
};

type ScoreBadgesProps = Pick<LeaderboardEntry, "chipUsed" | "transferCost">;

export default function ScoreBadges({ chipUsed, transferCost }: ScoreBadgesProps) {
  const chip = chipUsed ? CHIPS[chipUsed] : undefined;

  return (
    <>
      {chip && (
        <Badge title={chip.title} takesOff={chipUsed === "3xc" || chipUsed === "bboost"}>
          {chip.label}
        </Badge>
      )}

      {/* Shows the real points lost, such as -4 or -8. */}
      {transferCost ? (
        <Badge title="Points lost on transfers" takesOff>
          &minus;{transferCost}
        </Badge>
      ) : null}
    </>
  );
}

interface BadgeProps {
  title: string;
  // Pink means points were taken off. Lilac means the score did not change.
  takesOff: boolean;
  children: React.ReactNode;
}

function Badge({ title, takesOff, children }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn("shrink-0 rounded px-1.5 text-[13px] font-bold", takesOff ? "bg-pink" : "bg-lilac-deep")}
    >
      {children}
    </span>
  );
}
