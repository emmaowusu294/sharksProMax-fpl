// A calm block with about the same height as the list that is coming, so the
// page does not jump.
export function ListSkeleton() {
  return <div className="skeleton h-[480px]" role="status" aria-label="Loading" />;
}
