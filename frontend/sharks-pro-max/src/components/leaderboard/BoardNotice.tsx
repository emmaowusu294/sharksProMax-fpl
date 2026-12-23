import { formatTime } from "@/lib/scores";

interface BoardNoticeProps {
  isSavedCopy: boolean;
  isProvisional: boolean;
  lastUpdated: string | null;
}

// Says how fresh the scores are, and warns when FPL is down.
export default function BoardNotice({ isSavedCopy, isProvisional, lastUpdated }: BoardNoticeProps) {
  const time = lastUpdated ? formatTime(lastUpdated) : null;

  if (isSavedCopy) {
    return (
      <p role="status" className="rounded-xl bg-purple px-4 py-3 text-[15px] text-white">
        FPL is not answering, so these are our saved results
        {time && ` from ${time}`}.
      </p>
    );
  }

  return (
    <p className="text-[15px] text-purple-soft">
      {isProvisional && "Provisional: scores can still change. "}
      {time && `Updated ${time}`}
    </p>
  );
}
