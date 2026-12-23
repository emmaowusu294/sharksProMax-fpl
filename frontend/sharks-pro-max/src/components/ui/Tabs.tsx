import { cn } from "@/lib/utils";

interface TabsProps<T extends string> {
  label: string;
  tabs: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}

// A row of buttons where one is always selected.
export default function Tabs<T extends string>({ label, tabs, selected, onSelect }: TabsProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-lilac-deep p-1">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-pressed={tab.value === selected}
          onClick={() => onSelect(tab.value)}
          className={cn(
            "min-h-11 flex-1 rounded-lg px-2 text-[15px] font-bold",
            tab.value === selected ? "bg-purple text-white" : "text-purple",
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
