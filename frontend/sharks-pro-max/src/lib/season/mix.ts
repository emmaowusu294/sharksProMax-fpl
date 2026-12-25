// Two of one family never stand next to each other, as long as that is
// possible. "before" is the family of the story above the first one.
export function mixFamilies<T>(stories: T[], familyOf: (story: T) => string, before?: string): T[] {
  const left = [...stories];
  const order: T[] = [];
  let last = before;

  while (left.length > 0) {
    // The family with the most stories left must go now, or it ends in a row.
    const counts = new Map<string, number>();
    left.forEach((story) => counts.set(familyOf(story), (counts.get(familyOf(story)) ?? 0) + 1));
    const next =
      left.find((story) => counts.get(familyOf(story))! * 2 > left.length && familyOf(story) !== last) ??
      left.find((story) => familyOf(story) !== last) ??
      left[0];
    left.splice(left.indexOf(next), 1);
    order.push(next);
    last = familyOf(next);
  }

  return order;
}
