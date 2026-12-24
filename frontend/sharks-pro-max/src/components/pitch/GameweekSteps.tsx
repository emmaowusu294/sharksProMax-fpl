import { formatTime } from "@/lib/scores";
import { formatKickOff } from "@/lib/pitch/team";

interface GameweekStepsProps {
  value: number;
  latest: number;
  nextDeadline: string | null;
  onChange: (gameweek: number) => void;
}

// Two arrows with a list in the middle. It stops at the newest gameweek.
export default function GameweekSteps({ value, latest, nextDeadline, onChange }: GameweekStepsProps) {
  return (
    <div>
      <div className="flex gap-2">
        <Arrow label="Earlier gameweek" path="m15 5-7 7 7 7" disabled={value <= 1} onClick={() => onChange(value - 1)} />
        <select
          aria-label="Gameweek"
          className="field min-w-0 flex-1 font-semibold"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        >
          {Array.from({ length: latest }, (_, index) => latest - index).map((id) => (
            <option key={id} value={id}>
              Gameweek {id}
            </option>
          ))}
        </select>
        <Arrow label="Later gameweek" path="m9 5 7 7-7 7" disabled={value >= latest} onClick={() => onChange(value + 1)} />
      </div>
      {value >= latest && nextDeadline && (
        <p className="mt-1.5 text-sm text-purple-soft">New teams show after the deadline ({formatSoon(nextDeadline)}).</p>
      )}
    </div>
  );
}

// "Sat 11:00". More than 6 days away it also needs the date.
const formatSoon = (time: string) =>
  Date.parse(time) - Date.now() > 6 * 24 * 3_600_000 ? formatTime(time) : formatKickOff(time);

interface ArrowProps {
  label: string;
  path: string;
  disabled: boolean;
  onClick: () => void;
}

function Arrow({ label, path, disabled, onClick }: ArrowProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-xl bg-purple text-white disabled:bg-lilac-deep disabled:text-purple-soft"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
