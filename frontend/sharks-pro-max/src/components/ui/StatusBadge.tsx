import { cn } from "@/lib/utils";
import type { PaymentStatus } from "@/lib/types";

function normalize(status: PaymentStatus) {
  const s = status?.toLowerCase();
  if (s === "success") return "success";
  if (s === "pending") return "pending";
  if (s === "failed") return "failed";
  return "unknown";
}

const config: Record<
  string,
  { label: string; dot: string; text: string; bg: string }
> = {
  success: {
    label: "Paid",
    dot: "bg-success",
    text: "text-success",
    bg: "bg-success/10",
  },
  pending: {
    label: "Pending",
    dot: "bg-pending",
    text: "text-pending",
    bg: "bg-pending/10",
  },
  failed: {
    label: "Failed",
    dot: "bg-danger",
    text: "text-danger",
    bg: "bg-danger/10",
  },
  unknown: {
    label: "Unknown",
    dot: "bg-ink-faint",
    text: "text-ink-muted",
    bg: "bg-white/5",
  },
};

export default function StatusBadge({ status }: { status: PaymentStatus }) {
  const c = config[normalize(status)];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
        c.bg,
        c.text
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} aria-hidden="true" />
      {c.label}
    </span>
  );
}
