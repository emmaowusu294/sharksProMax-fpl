export default function ParticipantSkeletonList() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="px-5 py-5 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="h-4 w-32 animate-pulse rounded bg-raised" />

              <div className="mt-2 h-3 w-24 animate-pulse rounded bg-raised" />
            </div>

            <div className="h-7 w-20 animate-pulse rounded-full bg-raised" />
          </div>

          <div className="mt-4 flex gap-2">
            <div className="h-6 w-20 animate-pulse rounded-lg bg-raised" />

            <div className="h-6 w-20 animate-pulse rounded-lg bg-raised" />
          </div>
        </div>
      ))}
    </>
  );
}
