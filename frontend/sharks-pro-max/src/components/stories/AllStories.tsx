import PagePanel from "@/components/layout/PagePanel";
import LiveGuard from "@/components/live/LiveGuard";
import LiveStatus from "@/components/live/LiveStatus";
import { makeMain } from "@/lib/home/stories";
import { fromWeek, type LiveFeed, type LiveStory } from "@/lib/live/pick";
import type { HomeData } from "@/lib/live/useHome";
import type { SeasonAnswer } from "@/lib/season/answer";
import { areMatchesOn, fillTabs } from "@/lib/season/tabs";
import type { MainStory as Main, WeekStories } from "@/lib/stories/pick";
import type { Moment } from "@/lib/stories/week";
import type { LeaderboardEntry, LiveSnapshot } from "@/lib/types";
import MainStory from "./MainStory";
import ShortStories from "./ShortStories";
import StoryTabs from "./StoryTabs";

interface AllStoriesProps {
  data: HomeData;
  // The stories that need no live data.
  stories: WeekStories;
  // null when live stories are off or did not work.
  feed: LiveFeed | null;
  // The stories about the whole season. null when they are off.
  season: SeasonAnswer | null;
  moment: Moment;
  meId: number | null;
  onPickMe: (entryId: number) => void;
  onShow: (entry: LeaderboardEntry) => void;
}

// The main story, and below it the tabs with all the others.
export default function AllStories(props: AllStoriesProps) {
  // The old stories need nothing of the new ones, so they always work.
  const old = <WithoutLive {...props} season={null} />;
  const { feed, data: { live } } = props;

  return (
    <LiveGuard fallback={old}>
      {feed && live ? <WithLive {...props} feed={feed} live={live} /> : <WithoutLive {...props} />}
    </LiveGuard>
  );
}

function WithoutLive({ data, stories: { main, shorts }, season, moment, meId, onPickMe, onShow }: AllStoriesProps) {
  const week = data.weeks[data.weeks.length - 1];
  const isOn = moment !== "final";
  const tabs = season && fillTabs({ mine: [], league: shorts.map((story) => fromWeek(story, `Gameweek ${week.gameweek}`)) }, season, isOn ? "live" : null, data.loadedAt, main);

  return (
    <>
      <Top gameweek={week.gameweek} main={main} />
      <div className="mx-auto w-full max-w-3xl pb-8">
        {main && <MainStory main={main} week={week} moment={moment} meId={meId} onShow={onShow} />}
        {tabs ? (
          <StoryTabs tabs={tabs} week={week} meId={meId} onPickMe={onPickMe} onShow={onShow} />
        ) : (
          <ShortStories stories={shorts} week={week} onShow={onShow} />
        )}
      </div>
    </>
  );
}

function WithLive({ data, stories, feed, live, season, moment, meId, onPickMe, onShow }: AllStoriesProps & { feed: LiveFeed; live: LiveSnapshot }) {
  const { board, weeks } = data;
  const week = weeks[weeks.length - 1];

  // Who leads or has won is the main story. Without that, the biggest live
  // story takes over.
  const keepsWin = live.phase !== "before" && stories.main !== null && stories.main.isWin;
  const lead = keepsWin ? null : findLead(feed.league, live.phase === "after" ? stories.main?.type : undefined);
  const main = lead ? makeMain(lead) : stories.main;
  const isOpen = areMatchesOn(live.phase);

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

        <StoryTabs tabs={fillTabs({ mine: feed.mine, league }, season, live.phase, data.loadedAt, main)} week={week} meId={meId} onPickMe={onPickMe} onShow={onShow} />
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
