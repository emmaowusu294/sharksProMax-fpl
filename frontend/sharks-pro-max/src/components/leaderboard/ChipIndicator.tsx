interface ChipIndicatorProps {
  chipUsed: string | null;
}

export default function ChipIndicator({ chipUsed }: ChipIndicatorProps) {
  const chipLabels: Record<string, string> = {
    "3xc": "TC",
    bboost: "BB",
  };

  const label = chipUsed ? chipLabels[chipUsed] : null;

  if (!label) {
    return null;
  }

  return (
    <span
      className="inline-flex items-center rounded-md bg-danger/10 px-1.5 py-0.5 text-[10px] font-bold text-danger"
      title={chipUsed === "3xc" ? "Triple Captain used" : "Bench Boost used"}
    >
      {label}
    </span>
  );
}
