import { useMemo } from "react";
import Link from "next/link";
import ShortStories from "@/components/stories/ShortStories";
import StoryText from "@/components/stories/StoryText";
import { pickAll, type Story } from "@/lib/stories/pick";
import type { StoryWeek } from "@/lib/stories/week";
import type { LeaderboardEntry } from "@/lib/types";

interface StoryFeedProps {
  // The stories of this week that did not fit higher up.
  stories: Story[];
  weeks: StoryWeek[];
  meId: number | null;
  onShow: (entry: LeaderboardEntry) => void;
}

const WEEKS_TO_SHOW = 2;

// More of this week, then the main story of the weeks before it.
export default function StoryFeed({ stories, weeks, meId, onShow }: StoryFeedProps) {
  const week = weeks[weeks.length - 1];

  if (stories.length === 0 && weeks.length < 2) return null;

  return (
    <section className="mx-auto w-full max-w-[1120px] pt-8">
      <h2 className="px-5 text-[28px]">More stories</h2>
      <ShortStories stories={stories} week={week} onShow={onShow} />
      <EarlierWeeks weeks={weeks} meId={meId} />
    </section>
  );
}

interface EarlierWeeksProps {
  weeks: StoryWeek[];
  meId: number | null;
}

// The main story of the last two gameweeks, and the way to all the others.
export function EarlierWeeks({ weeks, meId }: EarlierWeeksProps) {
  const older = useMemo(
    () =>
      Array.from(pickAll(weeks.slice(0, -1), meId))
        .reverse()
        .slice(0, WEEKS_TO_SHOW),
    [weeks, meId],
  );

  if (older.length === 0) return null;

  return (
    <>
      <ul className="mt-4 grid gap-3 px-5 min-[900px]:grid-cols-2">
        {older.map(
          ([gameweek, { main }]) =>
            main && (
              <li key={gameweek}>
                <Link
                  href={`/gameweeks/${gameweek}`}
                  className="block h-full rounded-[4px_28px_4px_4px] bg-white px-5 py-4"
                >
                  <span className="text-[15px] font-bold text-purple-soft">Gameweek {gameweek}</span>
                  <b className="block text-xl font-black leading-tight">
                    <StoryText text={main.headline} />
                  </b>
                  <span className="mt-1 block">
                    <StoryText text={main.detail} part="detail" />
                  </span>
                </Link>
              </li>
            ),
        )}
      </ul>
      <p className="px-5 pt-2">
        <Link href="/gameweeks" className="text-link">
          See all gameweeks
        </Link>
      </p>
    </>
  );
}
