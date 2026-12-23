interface GameweekSelectProps {
  value: number;
  max: number;
  onChange: (gameweek: number) => void;
  disabled?: boolean;
}

export default function GameweekSelect({
  value,
  max,
  onChange,
  disabled,
}: GameweekSelectProps) {
  return (
    <select
      aria-label="Gameweek"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
      className="field font-semibold"
    >
      {Array.from({ length: max }, (_, index) => max - index).map((id) => (
        <option key={id} value={id}>
          Gameweek {id}
        </option>
      ))}
    </select>
  );
}
