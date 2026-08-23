"use client";

interface ParticipantSearchProps {
  value: string;
  onChange: (value: string) => void;
}

export default function ParticipantSearch({
  value,
  onChange,
}: ParticipantSearchProps) {
  return (
    <div className="relative">
      <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search manager or team"
        aria-label="Search manager or team"
        className="w-full rounded-full border border-line bg-bg-raised py-3 pl-11 pr-4 text-sm text-ink placeholder:text-ink-faint focus:border-cyan/50"
      />
    </div>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M20 20l-4.3-4.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
