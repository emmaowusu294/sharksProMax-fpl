interface StatCardProps {
  label: string;
  value: string;
  accent?: "cyan" | "lavender" | "success" | "neutral";
  className?: string;
}

const accentClasses: Record<NonNullable<StatCardProps["accent"]>, string> = {
  cyan: "text-cyan",
  lavender: "text-lavender-soft",
  success: "text-success",
  neutral: "text-ink",
};

export default function StatCard({
  label,
  value,
  accent = "neutral",
  className = "",
}: StatCardProps) {
  return (
    <div
      className={`surface-card min-w-0 flex flex-1 flex-col gap-1.5 px-2.5 py-4 sm:px-5 sm:py-5 ${className}`}
    >
      <span
        className={`scoreboard-digit scoreboard-underline whitespace-nowrap text-xl font-bold tracking-tight sm:text-4xl ${accentClasses[accent]}`}
      >
        {value}
      </span>

      <span className="eyebrow mt-2 text-ink-muted">{label}</span>
    </div>
  );
}
