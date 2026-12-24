import { getShirt } from "@/lib/pitch/clubs";
import { SHIRT } from "@/lib/shapes";

// Our own plain shirt. The white line around it keeps every colour clear of the
// purple pitch.
export default function Shirt({ clubCode, className }: { clubCode: string; className?: string }) {
  const { body, sleeves, trim } = getShirt(clubCode);

  return (
    <svg viewBox="0 0 64 60" className={className} aria-hidden="true">
      <path
        d={SHIRT.whole}
        fill={body}
        stroke="#fff"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d={SHIRT.sleeves} fill={sleeves} />
      <path d={SHIRT.cuffs} fill={trim} />
      <path d={SHIRT.collar} fill={trim} />
      <path
        d={SHIRT.whole}
        fill="none"
        stroke="#1a0647"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
