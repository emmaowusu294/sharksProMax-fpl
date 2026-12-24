import { OpeningArt, Wave } from "@/components/art/Art";
import { Brand } from "@/components/layout/PagePanel";
import StoryText from "@/components/stories/StoryText";
import { formatTime } from "@/lib/scores";
import { writeOpening } from "@/lib/stories/opening";
import type { Moment, StoryWeek } from "@/lib/stories/week";
import { isolate } from "@/lib/stories/you";
import type { HomeData } from "@/lib/live/useHome";
import type { Gameweek, LeaderboardEntry } from "@/lib/types";
import DeadlineRow from "./DeadlineRow";
import styles from "./home.module.css";

interface MyWeekProps {
  data: HomeData;
  moment: Moment;
  me: LeaderboardEntry | null;
  gameweeks: Gameweek[] | null;
  onPickMe: (entryId: number) => void;
  onShow: (entry: LeaderboardEntry) => void;
}

// The purple panel at the top of Home: how is my week going?
export default function MyWeek({ data, moment, me, gameweeks, onPickMe, onShow }: MyWeekProps) {
  const { board, live, weeks, next } = data;
  const oldFrom = board.isSavedCopy ? board.lastUpdated : live?.isOld ? live.updatedAt : null;

  return (
    <header className={`${styles.opening} on-purple`}>
      <OpeningArt styles={styles} />

      <div className={styles.inside}>
        <div className="flex items-center justify-between">
          <Brand />
          <span className="text-[15px]">Gameweek {board.gameweekId}</span>
        </div>

        {(board.isSavedCopy || live?.isOld) && (
          <p role="status" className="mb-2 rounded-xl bg-white px-4 py-2 text-[15px] leading-snug text-purple">
            FPL is not answering. These scores are {oldFrom ? `from ${formatTime(oldFrom)}` : "what we saved"}.
          </p>
        )}

        {me ? (
          <Mine weeks={weeks} moment={moment} me={me} onShow={onShow} />
        ) : (
          <>
            <h1>Which team is yours?</h1>
            <TeamPicker people={board.entries} onPick={onPickMe} />
          </>
        )}

        <DeadlineRow next={next} gameweeks={gameweeks} meId={me?.entryId ?? null} />
      </div>

      <Wave className={styles.edge} />
    </header>
  );
}

interface MineProps {
  weeks: StoryWeek[];
  moment: Moment;
  me: LeaderboardEntry;
  onShow: (entry: LeaderboardEntry) => void;
}

function Mine({ weeks, moment, me, onShow }: MineProps) {
  const { title, points, note, season } = writeOpening(weeks, me, moment);

  return (
    <>
      <h1>
        <StoryText text={title} />
      </h1>
      {note && <p className="mt-1 text-[15px]">{note}</p>}
      {(points !== null || season) && (
        <div className="mt-2.5 flex items-center gap-3.5">
          {points !== null && (
            <button type="button" className={styles.score} aria-label={`${points} points. See the sum`} onClick={() => onShow(me)}>
              {points} <small>{Math.abs(points) === 1 ? "point" : "points"}</small>
            </button>
          )}
          <p className="text-[15px] leading-snug">
            {moment === "live" && points !== null && <b className="block">Not final yet</b>}
            {season}
          </p>
        </div>
      )}
    </>
  );
}

interface TeamPickerProps {
  people: LeaderboardEntry[];
  onPick: (entryId: number) => void;
}

function TeamPicker({ people, onPick }: TeamPickerProps) {
  const sorted = people
    .filter((person) => !person.hasLeft)
    .sort((a, b) => a.teamName.localeCompare(b.teamName));

  return (
    <select
      aria-label="Pick your team"
      className="field mt-3 max-w-[440px] font-semibold"
      value=""
      onChange={(event) => onPick(Number(event.target.value))}
    >
      <option value="" disabled>
        Pick your team
      </option>
      {sorted.map((person) => (
        <option key={person.entryId} value={person.entryId}>
          {isolate(person.teamName)} ({isolate(person.managerName)})
        </option>
      ))}
    </select>
  );
}
