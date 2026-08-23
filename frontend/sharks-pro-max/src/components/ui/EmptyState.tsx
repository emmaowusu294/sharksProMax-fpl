interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
}

export default function EmptyState({ title, description, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      {icon && <div className="mb-1 text-ink-faint">{icon}</div>}
      <p className="font-display text-sm font-semibold text-ink">{title}</p>
      {description && (
        <p className="max-w-xs text-sm text-ink-muted">{description}</p>
      )}
    </div>
  );
}
