import Link from "next/link";
import { OpeningArt, Wave } from "@/components/art/Art";
import WeekFlyer from "@/components/flyers/WeekFlyer";
import { Brand } from "@/components/layout/PagePanel";
import Countdown from "@/components/stories/Countdown";
import StoryText from "@/components/stories/StoryText";
import { loadWeek } from "@/lib/flyers/week";
import { hasNoPoints } from "@/lib/live/lineup";
import { formatTime } from "@/lib/scores";
import { writeOpening } from "@/lib/stories/opening";
import type { Moment, StoryWeek } from "@/lib/stories/week";
import { isolate } from "@/lib/stories/you";
import type { Gameweek, GameweekLeaderboard, LeaderboardEntry, LiveSnapshot, NextEntries } from "@/lib/types";
import { AmIIn } from "./WhoIsIn";
import styles from "./home.module.css";

interface OpeningProps {
  board: GameweekLeaderboard;
  // null when live stories are off.
  live: LiveSnapshot | null;
  weeks: StoryWeek[];
  moment: Moment;
  me: LeaderboardEntry | null;
  note: string | null;
  gameweeks: Gameweek[] | null;
  // Who is in for the next gameweek.
  next: NextEntries | null;
  edge: "green" | "calm" | "lilac";
  onPickMe: (entryId: number) => void;
  onShow: (entry: LeaderboardEntry) => void;
}

// The big purple panel: how is my week going?
export default function Opening({
  board,
  live,
  weeks,
  moment,
  me,
  note,
  gameweeks,
  next,
  edge,
  onPickMe,
  onShow,
}: OpeningProps) {
  return (
    <header className={`${styles.opening} on-purple`}>
      <OpeningArt styles={styles} />

      <div className={styles.inside}>
        <div className="flex items-center justify-between">
          <Brand />
          <span className="text-[15px]">Gameweek {board.gameweekId}</span>
        </div>

        {board.isSavedCopy && (
          <p role="status" className="mb-3 rounded-xl bg-white px-4 py-2.5 text-[15px] text-purple">
            FPL is not answering. This is what we saved
            {board.lastUpdated && ` on ${formatTime(board.lastUpdated)}`}.
          </p>
        )}

        {me ? (
          <Mine weeks={weeks} moment={moment} me={me} note={note} onShow={onShow} />
        ) : (
          <>
            <h1>Hello! Which team is yours?</h1>
            <TeamPicker people={board.entries} onPick={onPickMe} />
          </>
        )}

        {me && (
          <div className="mt-3 flex flex-wrap gap-3">
            <Link
              href={`/members/${me.entryId}`}
              className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 font-bold text-purple"
            >
              My team
            </Link>
            {me.sharksPoints !== null && me.note === null && !hasNoPoints(board) && (
              <WeekFlyer
                entryId={me.entryId}
                isMe
                className="min-h-11 rounded-xl border-2 border-white px-4 font-bold"
                // The same table as on this page.
                load={() => loadWeek(me.entryId, { board, live })}
              />
            )}
          </div>
        )}

        <p className="mt-1 flex gap-6">
          <a href="#table" className="text-link">
            See the table
          </a>
          {me && (
            <Link href={`/members/${me.entryId}#season`} className="text-link">
              My season
            </Link>
          )}
        </p>

        <div className="mt-2">
          <AmIIn next={next} board={board} meId={me?.entryId ?? null} />
          <Countdown gameweeks={gameweeks} />
        </div>
      </div>

      <Wave className={`${styles.edge} ${styles[edge]}`} />
    </header>
  );
}

interface MineProps {
  weeks: StoryWeek[];
  moment: Moment;
  me: LeaderboardEntry;
  note: string | null;
  onShow: (entry: LeaderboardEntry) => void;
}

function Mine({ weeks, moment, me, note, onShow }: MineProps) {
  const opening = writeOpening(weeks, me, moment);
  const lines = [opening.note, note].filter(Boolean).join(" ");

  return (
    <>
      <h1>
        <StoryText text={opening.title} />
      </h1>
      <p className="mt-2.5 max-w-[36ch] text-[19px] font-bold leading-snug">
        <StoryText text={opening.start} />{" "}
        {opening.score && (
          <button type="button" className={styles.score} onClick={() => onShow(me)}>
            {opening.score}
          </button>
        )}
      </p>
      {lines && <p className="mt-1.5 max-w-[36ch]">{lines}</p>}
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
      className="field mt-4 max-w-[440px] font-semibold"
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
