import Link from "next/link";
import LiveStories from "@/components/live/LiveStories";
import MainStory from "@/components/stories/MainStory";
import type { HomeStories as Picked } from "@/lib/home/stories";
import type { Moment, StoryWeek } from "@/lib/stories/week";
import type { LeaderboardEntry } from "@/lib/types";

interface HomeStoriesProps {
  picked: Picked;
  week: StoryWeek;
  moment: Moment;
  onShow: (entry: LeaderboardEntry) => void;
}

// One main story, or three live ones during matches.
export default function HomeStories({ picked: { main, label, live }, week, moment, onShow }: HomeStoriesProps) {
  return (
    <section aria-label="Stories" data-keep="stories">
      {main && (
        <div className="-mx-5 min-[900px]:mx-0">
          <MainStory main={main} week={week} moment={moment} label={label ?? undefined} isShort onShow={onShow} />
        </div>
      )}
      {live.length > 0 && (
        <>
          <h2 className="text-[28px]">Happening now</h2>
          <div className="-mx-5">
            <LiveStories stories={live} week={week} unseen={[]} onShow={onShow} />
          </div>
        </>
      )}
      <Link href="/stories" className="btn-secondary mt-3 w-full">
        More stories
      </Link>
    </section>
  );
}
