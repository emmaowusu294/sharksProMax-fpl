interface StatCardProps {
  label: string;
  value: string;
  accent?: "cyan" | "lavender" | "success" | "neutral";
}

const accentClasses: Record<NonNullable<StatCardProps["accent"]>, string> = {
  cyan: "text-cyan",
  lavender: "text-lavender-soft",
  success: "text-success",
  neutral: "text-ink",
};

export default function StatCard({ label, value, accent = "neutral" }: StatCardProps) {
  return (
    <div className="surface-card flex flex-col gap-1.5 px-5 py-5">
      <span
        className={`scoreboard-digit scoreboard-underline text-3xl font-bold sm:text-4xl ${accentClasses[accent]}`}
      >
        {value}
      </span>
      <span className="eyebrow mt-2 text-ink-muted">{label}</span>
    </div>
  );
}
