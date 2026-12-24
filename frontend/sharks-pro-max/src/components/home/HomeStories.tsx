import type { ReactNode } from "react";
import LiveGuard from "@/components/live/LiveGuard";
import LiveStatus from "@/components/live/LiveStatus";
import LiveStories from "@/components/live/LiveStories";
import MainStory from "@/components/stories/MainStory";
import ShortStories from "@/components/stories/ShortStories";
import { splitTeams } from "@/lib/stories/you";
import type { LiveFeed, LiveStory } from "@/lib/live/pick";
import type { HomeData } from "@/lib/live/useHome";
import { tellFor, type MainStory as Main, type WeekStories } from "@/lib/stories/pick";
import type { Moment } from "@/lib/stories/week";
import type { Gameweek, LeaderboardEntry } from "@/lib/types";
import Opening from "./Opening";
import StoryFeed, { EarlierWeeks } from "./StoryFeed";
import styles from "./home.module.css";

interface HomeStoriesProps {
  data: HomeData;
  // The stories that need no live data.
  stories: WeekStories;
  // null when live stories are off or did not work.
  feed: LiveFeed | null;
  unseen: string[];
  moment: Moment;
  me: LeaderboardEntry | null;
  gameweeks: Gameweek[] | null;
  table: ReactNode;
  onPickMe: (entryId: number) => void;
  onShow: (entry: LeaderboardEntry) => void;
}

// My position, the main story, two short stories, the table, then more stories.
export default function HomeStories(props: HomeStoriesProps) {
  const other = <WithoutLive {...props} />;

  return props.feed && props.data.live ? (
    <LiveGuard fallback={other}>
      <WithLive {...props} feed={props.feed} live={props.data.live} />
    </LiveGuard>
  ) : (
    other
  );
}

function WithoutLive({ data, stories, moment, me, gameweeks, table, onPickMe, onShow }: HomeStoriesProps) {
  const { board, weeks } = data;
  const week = weeks[weeks.length - 1];

  // When I lead or have won, the top of the page already says so.
  const { main, shorts, note } = tellFor(stories, me?.entryId ?? null);

  return (
    <>
      <Opening
        board={board}
        live={data.live}
        weeks={weeks}
        moment={moment}
        me={me}
        note={note}
        gameweeks={gameweeks}
        next={data.next}
        edge={getEdge(main)}
        onPickMe={onPickMe}
        onShow={onShow}
      />

      <div className={styles.columns}>
        <section aria-label="Stories of the week">
          {main && <MainStory main={main} week={week} moment={moment} meId={me?.entryId} onShow={onShow} />}
          <ShortStories stories={shorts.slice(0, 2)} week={week} onShow={onShow} />
        </section>
        {table}
      </div>

      <StoryFeed stories={shorts.slice(2)} weeks={weeks} meId={me?.entryId ?? null} onShow={onShow} />
    </>
  );
}

interface WithLiveProps extends HomeStoriesProps {
  feed: LiveFeed;
  live: NonNullable<HomeData["live"]>;
}

function WithLive({ data, stories, feed, live, unseen, moment, me, gameweeks, table, onPickMe, onShow }: WithLiveProps) {
  const { board, weeks } = data;
  const week = weeks[weeks.length - 1];
  const mine = tellFor(stories, me?.entryId ?? null);

  // Who leads or has won is the main story. Without that, or when it is me and
  // the top of the page already says so, the biggest live story takes over.
  const keepsWin = live.phase !== "before" && mine.main !== null && mine.main.isWin;
  const lead = keepsWin ? null : findLead(feed.league, live.phase === "after" ? mine.main?.type : undefined);
  const main = keepsWin ? mine.main : lead ? makeMain(lead) : mine.main;

  const league = feed.league.filter(
    (story) =>
      story !== lead &&
      // Already told, in the main panel or at the top of the page.
      story.id !== `${board.gameweekId}:${main?.type}:week` &&
      !(mine.note !== null && story.id === `${board.gameweekId}:${stories.main?.type}:week`),
  );

  // Stories about me come first. Everybody reads the same facts.
  const all = [...feed.mine, ...league];
  const rest = all.slice(2);
  const parts = { mine: rest.filter((story) => story.mine), league: rest.filter((story) => !story.mine) };
  const isOpen = live.phase !== "after" && live.phase !== "before";

  return (
    <>
      <Opening
        board={board}
        live={data.live}
        weeks={weeks}
        moment={moment}
        me={me}
        note={mine.note}
        gameweeks={gameweeks}
        next={data.next}
        edge={getEdge(main)}
        onPickMe={onPickMe}
        onShow={onShow}
      />

      <div className={styles.columns}>
        <section aria-label="Live stories">
          {main && (
            <div data-keep="main">
              <MainStory
                main={main}
                week={week}
                moment={moment}
                meId={me?.entryId}
                label={lead ? (lead.label ?? (isOpen ? "Not final yet" : `Before gameweek ${live.nextGameweekId}`)) : undefined}
                onShow={onShow}
              />
            </div>
          )}
          {(isOpen || live.isOld) && <LiveStatus live={live} />}
          <LiveStories stories={all.slice(0, 2)} week={week} unseen={unseen} onShow={onShow} />
        </section>
        {table}
      </div>

      {parts.mine.length > 0 && (
        <section className={styles.more}>
          <h2>More about you</h2>
          <LiveStories wide stories={parts.mine} week={week} unseen={unseen} onShow={onShow} />
        </section>
      )}

      {parts.league.length > 0 && (
        <section className={styles.more}>
          <h2>{live.phase === "live" ? "Happening now" : "Around the league"}</h2>
          <LiveStories wide stories={parts.league} week={week} unseen={unseen} onShow={onShow} />
        </section>
      )}

      {weeks.length > 1 && (
        <section className={styles.more} data-keep="earlier">
          <h2>Earlier gameweeks</h2>
          <EarlierWeeks weeks={weeks} meId={me?.entryId ?? null} />
        </section>
      )}
    </>
  );
}

// The wave takes the colour of the panel below it.
const getEdge = (main: Main | null) => (!main ? "lilac" : main.isWin ? "green" : "calm");

// The big panel shows a figure and words, so two scores side by side stay in
// the feed.
function findLead(league: LiveStory[], type: string | undefined): LiveStory | null {
  return (
    league.find((story) => story.type === type) ??
    league.filter((story) => story.look !== "versus").sort((a, b) => b.score - a.score)[0] ??
    null
  );
}

const makeMain = (story: LiveStory): Main => ({
  ...story,
  // The headline is big enough to say the number once. A number in a team name
  // does not count.
  figure: splitTeams(story.headline).some((part) => !part.isTeam && part.text.includes(story.figure ?? "-"))
    ? null
    : story.figure,
  mood: "steady",
  isWin: false,
  stars: story.star === null ? [] : [story.star],
  mine: null,
});
