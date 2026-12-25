import FlyerLink from "@/components/flyers/FlyerLink";
import { StoryArt } from "@/components/art/Art";
import type { MainStory as Main } from "@/lib/stories/pick";
import { bestFirst, type Moment, type StoryWeek } from "@/lib/stories/week";
import type { LeaderboardEntry } from "@/lib/types";
import StoryText from "./StoryText";
import styles from "./stories.module.css";

interface MainStoryProps {
  main: Main;
  week: StoryWeek;
  moment: Moment;
  // Instead of the normal small line above the headline.
  label?: string;
  // Whoever picked "This is me".
  meId?: number | null;
  // Without the scores. Home already shows them in the race.
  isShort?: boolean;
  // For the link to a flyer.
  flyers?: number | "newest" | null;
  onShow: (entry: LeaderboardEntry) => void;
}

// The big story of a gameweek. Its mood changes the layout and the shapes.
export default function MainStory({ main, week, moment, label, meId, isShort = false, flyers, onShow }: MainStoryProps) {
  return (
    <article
      className={styles.story}
      data-mood={main.mood}
      // Green means someone leads or has won. Any other story is lilac.
      data-calm={!main.isWin || undefined}
      // On Home a long headline gets smaller letters, so the page stays short.
      data-long={(isShort && !main.isWin && main.headline.length > 50) || undefined}
    >
      <StoryArt mood={main.mood} styles={styles} />
      <span className={styles.corner}>
        <FlyerLink story={main} gameweek={flyers} />
      </span>
      <p className={styles.label}>{label ?? getLabel(main, week, moment)}</p>
      {!main.isWin && main.figure && <Figure text={main.figure} unit={main.unit} />}
      <h2>
        <StoryText text={main.headline} />
      </h2>
      <p className={styles.detail}>
        <StoryText text={main.detail} part="detail" />
      </p>
      {main.isWin && !isShort && <Scores main={main} week={week} meId={meId} onShow={onShow} />}
    </article>
  );
}

function getLabel(main: Main, week: StoryWeek, moment: Moment): string {
  if (moment === "before") return `Before gameweek ${week.gameweek}`;
  if (moment === "live") return "Not final yet";
  return main.isWin ? `Gameweek ${week.gameweek} result` : `Gameweek ${week.gameweek}`;
}

// The score behind the story. Tap it to see how it was worked out.
function Scores({ main, week, meId, onShow }: Omit<MainStoryProps, "moment" | "label" | "isShort" | "flyers">) {
  const people = bestFirst(week.entries.filter((entry) => entry.isIn));

  // A close week shows both scores. A shared one shows everybody in front.
  const shown =
    main.mood === "close"
      ? people.slice(0, 2)
      : people.filter((entry) => main.stars.includes(entry.entryId)).slice(0, 3);

  return (
    <div className={styles.scores}>
      {shown.map((entry) => (
        <button key={entry.entryId} type="button" onClick={() => onShow(entry)}>
          <b>
            {entry.sharksPoints}
            <small>{entry.sharksPoints === 1 ? "point" : "points"}</small>
          </b>
          <span>
            <bdi>{entry.entryId === meId ? "You" : entry.teamName}</bdi>
            {entry.entryId !== meId && <small>{entry.managerName}</small>}
            <u>See the sum</u>
          </span>
        </button>
      ))}
    </div>
  );
}

// A big number, with what it counts in small letters.
export function Figure({ text, unit }: { text: string; unit: string | null }) {
  return (
    <span className={styles.count}>
      <span
        className={styles.figure}
        // Pink is only for points taken off.
        data-off={text.startsWith("\u2212") || undefined}
        data-long={text.length > 4 || undefined}
      >
        {text}
      </span>
      {unit && <small>{unit}</small>}
    </span>
  );
}
