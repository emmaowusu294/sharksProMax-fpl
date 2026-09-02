interface ExtraTransferIndicatorProps {
  hasExtraTransfers: boolean;
}

export default function ExtraTransferIndicator({
  hasExtraTransfers,
}: ExtraTransferIndicatorProps) {
  if (!hasExtraTransfers) {
    return null;
  }

  return (
    <span className="rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-[10px] font-semibold text-danger">
      ET
    </span>
  );
}
