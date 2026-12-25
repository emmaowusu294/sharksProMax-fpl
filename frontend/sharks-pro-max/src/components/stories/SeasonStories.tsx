import { useCallback } from "react";
import LiveGuard from "@/components/live/LiveGuard";
import LiveStories from "@/components/live/LiveStories";
import { getSeasonStories } from "@/lib/api";
import type { SeasonQuestion } from "@/lib/season/answer";
import { useLoad } from "@/lib/useLoad";

interface SeasonStoriesProps {
  title: string;
  // One team, for its own page. Or two teams, for Compare.
  about?: number;
  pair?: [number, number];
  meId: number | null;
}

// A few stories about the season on another page. Nothing at all while they are
// loading, switched off or broken. It stands low on the page, so nothing jumps.
export default function SeasonStories({ title, about, pair, meId }: SeasonStoriesProps) {
  const [a, b] = pair ?? [];
  const load = useCallback(() => {
    const question: SeasonQuestion = { me: meId, about, pair: a && b ? [a, b] : null };
    return getSeasonStories(question).catch(() => null);
  }, [meId, about, a, b]);
  const { data } = useLoad(load);

  // Two teams side by side need a line on top: the share button stands on it.
  const stories = (data ? [...(data.about ?? []), ...(data.pair ? [data.pair] : [])] : []).map((story) =>
    story.look === "versus" ? { ...story, label: `Season, after gameweek ${data!.gameweek}` } : story,
  );
  if (stories.length === 0) return null;

  return (
    <LiveGuard fallback={null}>
      <section>
        <h2 className="text-[26px]">{title}</h2>
        <div className="-mx-5">
          <LiveStories stories={stories} week={{ entries: [] }} unseen={[]} onShow={() => {}} />
        </div>
      </section>
    </LiveGuard>
  );
}
