import { getShirt } from "@/lib/pitch/clubs";

// Our own plain shirt. The white line around it keeps every colour clear of the
// purple pitch.
export default function Shirt({ clubCode, className }: { clubCode: string; className?: string }) {
  const { body, sleeves, trim } = getShirt(clubCode);

  return (
    <svg viewBox="0 0 64 60" className={className} aria-hidden="true">
      <path
        d="M22 5 6 13 1 29l12 5 3-7v30h32V27l3 7 12-5-5-16-16-8c-3 7-17 7-20 0Z"
        fill={body}
        stroke="#fff"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M22 5 6 13 1 29l12 5 3-7V12ZM42 5l16 8 5 16-12 5-3-7V12Z" fill={sleeves} />
      <path d="m1 29 12 5 1.4-3.4-12-5ZM63 29l-12 5-1.4-3.4 12-5Z" fill={trim} />
      <path d="M22 5c3 7 17 7 20 0l-3.6-1.4c-2 3.6-10.800 3.600-12.800 0Z" fill={trim} />
      <path
        d="M22 5 6 13 1 29l12 5 3-7v30h32V27l3 7 12-5-5-16-16-8c-3 7-17 7-20 0Z"
        fill="none"
        stroke="#1a0647"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
