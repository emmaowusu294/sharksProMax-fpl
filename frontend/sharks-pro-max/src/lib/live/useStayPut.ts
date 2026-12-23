import { useCallback, useLayoutEffect, useRef } from "react";

// New stories come in above the one you are reading. This hook keeps that one
// at the same height on the screen, so nothing jumps.
//
// Call hold() just before the new data goes in.
export function useStayPut(): () => void {
  const held = useRef<{ key: string; top: number }[]>([]);

  const hold = useCallback(() => {
    // At the top of the page there is nothing to protect.
    if (window.scrollY < 80) return;

    held.current = Array.from(document.querySelectorAll<HTMLElement>("[data-keep]"))
      .map((element) => ({ key: element.dataset.keep!, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.bottom > 80 && box.top < window.innerHeight)
      // What starts on the screen comes first, then what only passes through it.
      .sort((a, b) => Number(a.box.top < 0) - Number(b.box.top < 0))
      .map(({ key, box }) => ({ key, top: box.top }));
  }, []);

  // This runs after every change, before you see it. New data can come in more
  // than one step, because the "New" marks follow the stories. So we only let go
  // when the browser is about to draw.
  useLayoutEffect(() => {
    if (held.current.length === 0) return;

    for (const { key, top } of held.current) {
      const element = document.querySelector(`[data-keep="${CSS.escape(key)}"]`);

      if (element) {
        window.scrollBy({ top: element.getBoundingClientRect().top - top, behavior: "instant" });
        break;
      }
    }

    requestAnimationFrame(() => (held.current = []));
  });

  return hold;
}
