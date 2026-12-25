import { useState } from "react";
import LiveStories from "@/components/live/LiveStories";
import Tabs from "@/components/ui/Tabs";
import TeamPicker from "@/components/ui/TeamPicker";
import { useUnseen } from "@/lib/live/useUnseen";
import type { LiveStory } from "@/lib/live/pick";
import { FIRST, type StoryTab, type StoryTabs as Filled } from "@/lib/season/tabs";
import type { StoryWeek } from "@/lib/stories/week";
import type { LeaderboardEntry } from "@/lib/types";
import styles from "./stories.module.css";

interface StoryTabsProps {
  tabs: Filled;
  week: StoryWeek;
  meId: number | null;
  onPickMe: (entryId: number) => void;
  onShow: (entry: LeaderboardEntry) => void;
}

// "For you", "The league", and "Live" while matches are on.
export default function StoryTabs({ tabs, week, meId, onPickMe, onShow }: StoryTabsProps) {
  const [chosen, setChosen] = useState<StoryTab | null>(null);
  const usual: StoryTab = tabs.live ? "live" : meId ? "mine" : "league";
  const tab = chosen === "live" && !tabs.live ? usual : (chosen ?? usual);

  const live = tabs.live ? [...tabs.live.mine, ...tabs.live.league] : [];
  const unseen = useUnseen([...live, ...tabs.mine, ...tabs.league].map((story) => story.id));
  const shared = { week, unseen, onShow };

  return (
    <>
      <div className={styles.tabs}>
        <Tabs<StoryTab>
          label="Stories"
          tabs={[
            { value: "mine", label: "For you" },
            { value: "league", label: "The league" },
            ...(tabs.live ? [{ value: "live" as const, label: "Live" }] : []),
          ]}
          selected={tab}
          onSelect={setChosen}
        />
      </div>

      {tab === "live" && tabs.live && (
        <>
          <Group title="About you" stories={tabs.live.mine} {...shared} />
          <Group title="Happening now" stories={tabs.live.league} {...shared} />
        </>
      )}

      {tab === "mine" && !meId && (
        <div className={styles.empty}>
          <TeamPicker
            label="Which team is yours?"
            people={week.entries.filter((entry) => !entry.hasLeft)}
            value={null}
            onPick={onPickMe}
          />
        </div>
      )}
      {tab !== "live" && <Some key={tab} stories={tabs[tab]} {...shared} />}
      {tab !== "live" && tabs[tab].length === 0 && (tab === "league" || meId) && (
        <p className={styles.empty}>New stories come after the matches.</p>
      )}
    </>
  );
}

type GroupProps = Pick<StoryTabsProps, "week" | "onShow"> & { stories: LiveStory[]; unseen: string[] };

function Group({ title, ...rest }: GroupProps & { title: string }) {
  return rest.stories.length === 0 ? null : (
    <section className={styles.group}>
      <h2>{title}</h2>
      <LiveStories wide {...rest} />
    </section>
  );
}

// The best ones, and the rest after a tap.
function Some({ stories, ...rest }: GroupProps) {
  const [showsAll, setShowsAll] = useState(false);

  return (
    <>
      <LiveStories wide stories={showsAll ? stories : stories.slice(0, FIRST)} {...rest} />
      {!showsAll && stories.length > FIRST && (
        <div className={styles.more}>
          <button type="button" className="btn-secondary w-full" onClick={() => setShowsAll(true)}>
            Show more
          </button>
        </div>
      )}
    </>
  );
}
