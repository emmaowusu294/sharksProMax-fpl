import Picker from "./Picker";

interface MonthPickerProps {
  value: string;
  // Oldest first.
  months: string[];
  onChange: (month: string) => void;
  className?: string;
}

export default function MonthPicker({ value, months, onChange, className }: MonthPickerProps) {
  return (
    <Picker
      label="Month"
      value={value}
      options={[...months].reverse().map((name) => ({ value: name, title: name }))}
      onPick={onChange}
      className={className}
    />
  );
}
