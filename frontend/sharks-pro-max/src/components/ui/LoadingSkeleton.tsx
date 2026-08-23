export function StatCardSkeleton() {
  return <div className="skeleton h-[92px] rounded-2xl" />;
}

export function ParticipantRowSkeleton() {
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="skeleton h-9 w-9 shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="skeleton h-3.5 w-1/3 rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
      </div>
      <div className="skeleton h-5 w-14 rounded-full" />
    </div>
  );
}

export function GameweekCardSkeleton() {
  return <div className="skeleton h-20 rounded-2xl" />;
}

export function HeroSkeleton() {
  return (
    <div className="surface-card px-6 py-10 sm:px-10">
      <div className="skeleton h-4 w-24 rounded" />
      <div className="skeleton mt-4 h-9 w-2/3 rounded" />
      <div className="skeleton mt-3 h-4 w-1/2 rounded" />
      <div className="skeleton mt-8 h-12 w-44 rounded-full" />
    </div>
  );
}
