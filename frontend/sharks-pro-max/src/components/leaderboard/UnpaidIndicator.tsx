interface UnpaidIndicatorProps {
  isPaid: boolean;
}

export default function UnpaidIndicator({ isPaid }: UnpaidIndicatorProps) {
  if (isPaid) {
    return null;
  }

  return (
    <span className="rounded-md border border-danger/30 bg-danger/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-danger">
      Unpaid
    </span>
  );
}
