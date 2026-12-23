import { formatTime } from "@/lib/scores";

interface BoardNoticeProps {
  isSavedCopy: boolean;
  isProvisional: boolean;
  lastUpdated: string | null;
}

// Says how fresh the scores are, and warns when FPL is down.
export default function BoardNotice({
  isSavedCopy,
  isProvisional,
  lastUpdated,
}: BoardNoticeProps) {
  const time = lastUpdated ? formatTime(lastUpdated) : null;

  if (isSavedCopy) {
    return (
      <p
        role="status"
        className="rounded-xl border border-pending/30 bg-pending/10 px-4 py-3 text-sm text-pending"
      >
        FPL is not answering, so these are our saved results
        {time && ` from ${time}`}.
      </p>
    );
  }

  return (
    <p className="text-xs text-ink-faint">
      {isProvisional && "Provisional: scores can still change. "}
      {time && `Updated ${time}`}
    </p>
  );
}
