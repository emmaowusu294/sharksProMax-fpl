import type { TeamsProblem } from "@/lib/pitch/useTeams";

interface TeamsMessageProps {
  problem: TeamsProblem | null;
  onRetry: () => void;
  // The page already says that FPL is down.
  isKnown?: boolean;
}

// Stands where the pitch would be. The rest of the page still works.
export default function TeamsMessage({ problem, onRetry, isKnown = false }: TeamsMessageProps) {
  const isOff = problem?.kind === "off";

  return (
    <div role="status" className="rounded-[4px_28px_4px_4px] bg-white px-5 py-5">
      <h2 className="text-2xl">{isOff ? "Teams are switched off." : "We can't show the players now."}</h2>
      {!isKnown && (
        <p className="mt-1.5 text-purple-soft">
          {isOff
            ? "An admin turned off live FPL data. The scores still work."
            : problem?.kind === "error" && problem.message}
        </p>
      )}
      {!isOff && (
        <button type="button" className="btn-secondary mt-4" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
