interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export default function ErrorState({
  title = "We couldn't load this.",
  description = "Please try again.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className="rounded-xl bg-white px-5 py-6">
      <p className="text-xl font-extrabold">{title}</p>
      <p className="mt-1">{description}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-4">
          Try again
        </button>
      )}
    </div>
  );
}
