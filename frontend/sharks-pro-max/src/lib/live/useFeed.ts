import { useLayoutEffect, useMemo, useRef } from "react";
import type { WeekStories } from "../stories/pick";
import { keepOrder } from "./order";
import { pickLive, type LiveFeed } from "./pick";
import type { HomeData } from "./useHome";

// The live stories for this visitor. null means: use the other stories.
// hasDrama: also the new kinds of match days.
export function useFeed(data: HomeData | null, stories: WeekStories | null, meId: number | null, hasDrama: boolean): LiveFeed | null {
  const order = useRef<{ who: number | null; ids: string[] }>({ who: null, ids: [] });

  const feed = useMemo((): LiveFeed | null => {
    if (!data?.live || !stories) return null;

    try {
      const found = pickLive(data.live, data.weeks, data.history, stories, meId, data.loadedAt, data.next, true, hasDrama);

      // Somebody else picked "This is me", so the old order means nothing.
      const before = order.current.who === meId ? order.current.ids : [];

      return before.length === 0
        ? found
        : { mine: keepOrder(before, found.mine), league: keepOrder(before, found.league) };
    } catch (problem) {
      // Never let live stories break the page.
      console.warn("Live stories are not possible now.", problem);
      return null;
    }
  }, [data, stories, meId, hasDrama]);

  useLayoutEffect(() => {
    if (!feed) return;

    order.current = { who: meId, ids: [...feed.mine, ...feed.league].map((story) => story.id) };
  }, [feed, meId]);

  return feed;
}
