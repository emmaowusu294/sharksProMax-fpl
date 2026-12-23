import { cn } from "@/lib/utils";

interface TabsProps<T extends string> {
  label: string;
  tabs: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}

// A row of buttons where one is always selected.
export default function Tabs<T extends string>({
  label,
  tabs,
  selected,
  onSelect,
}: TabsProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex rounded-2xl border border-line bg-bg p-1"
    >
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={tab.value === selected}
          onClick={() => onSelect(tab.value)}
          className={cn(
            "min-h-11 flex-1 rounded-xl px-2 text-sm font-semibold transition-colors",
            tab.value === selected
              ? "bg-bg-raised text-cyan"
              : "text-ink-muted hover:text-ink",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
