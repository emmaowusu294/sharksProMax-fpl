import { cn } from "@/lib/utils";

export default function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {/* <svg
        width="26"
        height="26"
        viewBox="0 0 26 26"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 15c4-7 10-11 17-11 2 0 4 .4 5 1-1 3-3 5-5.5 6.2C21 12.6 23 14.5 24 17c-3.5 1-7-.2-9-2.4C12 17.8 7.5 19 3 18c1-.9 1.8-1.9 2.4-3C4 15.6 2.9 15.4 2 15Z"
          fill="#2EE9E2"
        />
      </svg> */}
      <span className="font-display text-[15px] font-bold tracking-tight text-ink">
        SHARKS<span className="text-cyan"> PRO MAX</span>
      </span>
    </div>
  );
}
