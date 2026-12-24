import PagePanel from "@/components/layout/PagePanel";
import LiveGuard from "@/components/live/LiveGuard";
import LiveStatus from "@/components/live/LiveStatus";
import LiveStories from "@/components/live/LiveStories";
import { makeMain } from "@/lib/home/stories";
import type { LiveFeed, LiveStory } from "@/lib/live/pick";
import type { HomeData } from "@/lib/live/useHome";
import type { MainStory as Main, WeekStories } from "@/lib/stories/pick";
import type { Moment } from "@/lib/stories/week";
import type { LeaderboardEntry, LiveSnapshot } from "@/lib/types";
import MainStory from "./MainStory";
import ShortStories from "./ShortStories";
import styles from "./stories.module.css";

interface AllStoriesProps {
  data: HomeData;
  // The stories that need no live data.
  stories: WeekStories;
  // null when live stories are off or did not work.
  feed: LiveFeed | null;
  unseen: string[];
  moment: Moment;
  meId: number | null;
  onShow: (entry: LeaderboardEntry) => void;
}

// The main story, then the ones about me, then everybody else.
export default function AllStories(props: AllStoriesProps) {
  const other = <WithoutLive {...props} />;

  return props.feed && props.data.live ? (
    <LiveGuard fallback={other}>
      <WithLive {...props} feed={props.feed} live={props.data.live} />
    </LiveGuard>
  ) : (
    other
  );
}

function WithoutLive({ data, stories: { main, shorts }, moment, meId, onShow }: AllStoriesProps) {
  const week = data.weeks[data.weeks.length - 1];

  return (
    <>
      <Top gameweek={week.gameweek} main={main} />
      <div className="mx-auto w-full max-w-3xl pb-8">
        {main && <MainStory main={main} week={week} moment={moment} meId={meId} onShow={onShow} />}
        <ShortStories stories={shorts} week={week} onShow={onShow} />
      </div>
    </>
  );
}

function WithLive({ data, stories, feed, live, unseen, moment, meId, onShow }: AllStoriesProps & { feed: LiveFeed; live: LiveSnapshot }) {
  const { board, weeks } = data;
  const week = weeks[weeks.length - 1];

  // Who leads or has won is the main story. Without that, the biggest live
  // story takes over.
  const keepsWin = live.phase !== "before" && stories.main !== null && stories.main.isWin;
  const lead = keepsWin ? null : findLead(feed.league, live.phase === "after" ? stories.main?.type : undefined);
  const main = lead ? makeMain(lead) : stories.main;
  const isOpen = live.phase !== "after" && live.phase !== "before";

  // The main story is told already.
  const league = feed.league.filter(
    (story) => story !== lead && story.id !== `${board.gameweekId}:${main?.type}:week`,
  );

  return (
    <>
      <Top gameweek={week.gameweek} main={main} />
      <div className="mx-auto w-full max-w-[1120px] pb-8">
        {main && (
          <div data-keep="main">
            <MainStory
              main={main}
              week={week}
              moment={moment}
              meId={meId}
              label={lead ? (lead.label ?? (isOpen ? "Not final yet" : `Before gameweek ${live.nextGameweekId}`)) : undefined}
              onShow={onShow}
            />
          </div>
        )}
        {(isOpen || live.isOld) && <LiveStatus live={live} />}

        {feed.mine.length > 0 && (
          <section className={styles.group}>
            <h2>About you</h2>
            <LiveStories wide stories={feed.mine} week={week} unseen={unseen} onShow={onShow} />
          </section>
        )}
        {league.length > 0 && (
          <section className={styles.group}>
            <h2>{live.phase === "live" ? "Happening now" : "Around the league"}</h2>
            <LiveStories wide stories={league} week={week} unseen={unseen} onShow={onShow} />
          </section>
        )}
      </div>
    </>
  );
}

// The wave takes the colour of the panel below it.
function Top({ gameweek, main }: { gameweek: number; main: Main | null }) {
  return (
    <PagePanel title="Stories" edge={main ? (main.isWin ? "green" : "calm") : undefined}>
      <p>Gameweek {gameweek}</p>
    </PagePanel>
  );
}

// The big panel shows a figure and words, so two scores side by side stay in
// the feed.
function findLead(league: LiveStory[], type: string | undefined): LiveStory | null {
  return (
    league.find((story) => story.type === type) ??
    league.filter((story) => story.look !== "versus").sort((a, b) => b.score - a.score)[0] ??
    null
  );
}
