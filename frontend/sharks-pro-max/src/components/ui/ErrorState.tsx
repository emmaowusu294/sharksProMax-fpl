interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export default function ErrorState({
  title = "Something went wrong.",
  description = "We couldn't load this information.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-bg-surface px-6 py-10 text-center">
      <p className="font-display text-sm font-semibold text-ink">{title}</p>
      <p className="max-w-xs text-sm text-ink-muted">{description}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-2 px-5 py-2.5 text-xs">
          Try again
        </button>
      )}
    </div>
  );
}
