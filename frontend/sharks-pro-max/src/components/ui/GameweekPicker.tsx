import Picker from "./Picker";

interface GameweekPickerProps {
  value: number;
  // The newest one you can choose. It stands on top.
  max: number;
  onChange: (gameweek: number) => void;
  disabled?: boolean;
  className?: string;
}

export default function GameweekPicker({ value, max, onChange, disabled, className }: GameweekPickerProps) {
  return (
    <Picker
      label="Gameweek"
      value={value}
      options={Array.from({ length: max }, (_, index) => max - index).map((id) => ({ value: id, title: `Gameweek ${id}` }))}
      onPick={onChange}
      disabled={disabled}
      className={className}
    />
  );
}
