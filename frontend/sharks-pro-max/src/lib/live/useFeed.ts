import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { WeekStories } from "../stories/pick";
import { findUnseen, keepOrder } from "./order";
import { pickLive, type LiveFeed } from "./pick";
import type { HomeData } from "./useHome";

// The live stories for this visitor. null means: use the other stories.
// marksNew: remember which ones this phone has shown, and mark the others.
export function useFeed(data: HomeData | null, stories: WeekStories | null, meId: number | null, marksNew: boolean) {
  const order = useRef<{ who: number | null; ids: string[] }>({ who: null, ids: [] });
  const [unseen, setUnseen] = useState<string[]>([]);

  const feed = useMemo((): LiveFeed | null => {
    if (!data?.live || !stories) return null;

    try {
      const found = pickLive(data.live, data.weeks, data.history, stories, meId, data.loadedAt, data.next);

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
  }, [data, stories, meId]);

  // Before the browser draws, so the marks do not push the page down later.
  useLayoutEffect(() => {
    if (!feed) return;

    const ids = [...feed.mine, ...feed.league].map((story) => story.id);
    order.current = { who: meId, ids };

    if (!marksNew) return;
    const fresh = findUnseen(ids);
    if (fresh.length > 0) setUnseen((before) => [...before, ...fresh]);
  }, [feed, meId, marksNew]);

  return { feed, unseen };
}
