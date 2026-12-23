import type { Mood } from "@/lib/stories/kinds";

// Our own shapes: a shark fin and a wave, drawn by hand as curves. They stay
// at the bottom of a panel, so they never sit behind small text.

// The front edge swells out, the tip leans back, the back edge curves in.
const FIN = "M0 400C40 250 130 70 340 0C292 118 300 268 392 400Z";

type Styles = Record<string, string>;

interface FinProps {
  x: number;
  y: number;
  size: number;
  fill: string;
  flip?: boolean;
}

function Fin({ x, y, size, fill, flip = false }: FinProps) {
  return (
    <path
      d={FIN}
      fill={fill}
      transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size})`}
    />
  );
}

// A wave as wide as the panel. It stretches, so it has no fixed shape.
export function Wave({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 520 60" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 34C76 2 160 0 248 24S420 58 520 14V60H0Z" fill="currentColor" />
    </svg>
  );
}

// The top panel: two great fins cutting through a wave, partly cut off.
export function OpeningArt({ styles }: { styles: Styles }) {
  return (
    <div className={styles.openingArt} aria-hidden="true">
      <svg viewBox="0 0 400 400" preserveAspectRatio="xMaxYMax meet">
        <Fin x={-10} y={0} size={1} fill="#4a1fa8" />
        <Fin x={190} y={130} size={0.7} fill="#6a35dc" />
      </svg>
      <Wave className={styles.openingWave} />
    </div>
  );
}

// The winner story. The shapes tell the same story as the words.
export function StoryArt({ mood, styles }: { mood: Mood; styles: Styles }) {
  const light = "var(--fin-light)";
  const deep = "var(--fin-deep)";

  return (
    <div className={styles.storyArt} aria-hidden="true">
      <svg viewBox="0 0 400 400" preserveAspectRatio={mood === "shared" ? "xMidYMax meet" : "xMaxYMax meet"}>
        {/* One fin far ahead of a small one. */}
        {mood === "runaway" && (
          <>
            <Fin x={56} y={0} size={1} fill={light} />
            <Fin x={-60} y={316} size={0.21} fill={deep} />
          </>
        )}
        {/* Two fins side by side, almost the same height. */}
        {mood === "close" && (
          <>
            <Fin x={90} y={0} size={1} fill={deep} />
            <Fin x={-150} y={16} size={0.96} fill={light} />
          </>
        )}
        {/* The same fin twice, facing itself. */}
        {mood === "shared" && (
          <>
            <Fin x={-176} y={0} size={1} fill={light} />
            <Fin x={576} y={0} size={1} fill={deep} flip />
          </>
        )}
        {/* A fin coming up from the other side. */}
        {mood === "shock" && <Fin x={20} y={0} size={1} fill={light} flip />}
        {mood === "steady" && <Fin x={56} y={0} size={1} fill={light} />}
      </svg>
      {/* A low week is only calm water. */}
      {mood !== "close" && mood !== "shared" && <Wave className={styles.storyWave} />}
    </div>
  );
}
