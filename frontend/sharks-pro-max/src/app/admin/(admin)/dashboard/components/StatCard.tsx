interface StatCardProps {
  label: string;
  value: number;
  description: string;
  variant?: "default" | "cyan" | "warning" | "danger";
}

export default function StatCard({
  label,
  value,
  description,
  variant = "default",
}: StatCardProps) {
  const styles = {
    default: {
      card: "border-white/10 bg-surface",
      label: "text-ink-muted",
    },
    cyan: {
      card: "border-cyan/20 bg-cyan/5",
      label: "text-cyan",
    },
    warning: {
      card: "border-amber-400/20 bg-amber-400/5",
      label: "text-amber-300",
    },
    danger: {
      card: "border-danger/20 bg-danger/5",
      label: "text-danger",
    },
  };

  const style = styles[variant];

  return (
    <div className={`rounded-[22px] border p-5 ${style.card}`}>
      <p
        className={`text-[10px] font-bold uppercase tracking-[0.16em] ${style.label}`}
      >
        {label}
      </p>

      <p className="mt-4 text-3xl font-bold tracking-[-0.04em] text-ink">
        {value}
      </p>

      <p className="mt-1 text-xs text-ink-faint">{description}</p>
    </div>
  );
}
