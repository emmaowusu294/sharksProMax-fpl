import { useMemo } from "react";
import Picker from "./Picker";

interface TeamPickerProps {
  label: string;
  people: { entryId: number; teamName: string; managerName: string }[];
  value: number | null;
  onPick: (entryId: number) => void;
  className?: string;
}

// Every team by name. The person below it tells two teams with one name apart.
export default function TeamPicker({ label, people, value, onPick, className }: TeamPickerProps) {
  const options = useMemo(
    () =>
      [...people]
        .sort((a, b) => a.teamName.localeCompare(b.teamName) || a.managerName.localeCompare(b.managerName))
        .map((person) => ({ value: person.entryId, title: person.teamName, sub: person.managerName })),
    [people],
  );

  return <Picker label={label} value={value} options={options} onPick={onPick} search="team" className={className} />;
}
