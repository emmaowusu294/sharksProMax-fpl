interface EmptyStateProps {
  title: string;
  description?: string;
}

export default function EmptyState({ title, description }: EmptyStateProps) {
  return (
    <div className="rounded-xl bg-lilac-deep px-5 py-5">
      <p className="font-extrabold">{title}</p>
      {description && <p className="mt-1 text-[15px]">{description}</p>}
    </div>
  );
}
