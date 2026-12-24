import { useEffect, type RefObject } from "react";

// The keyboard of a phone slides over the page, and the page does not get
// smaller. This tells a pop-up how much room is left (--room) and how high the
// keyboard is (--keyboard), so it can stand on top of it.
export function useRoomAboveKeyboard(popUp: RefObject<HTMLElement>, open: boolean) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!open || !view) return;

    function measure() {
      const style = popUp.current?.style;
      if (!style || !view) return;

      // Somebody who zooms in also sees less, but that is not a keyboard.
      if (view.scale > 1.01) return;

      const hidden = document.documentElement.clientHeight - view.height - view.offsetTop;
      style.setProperty("--room", `${Math.round(view.height)}px`);
      style.setProperty("--keyboard", `${Math.max(0, Math.round(hidden))}px`);
    }

    measure();
    view.addEventListener("resize", measure);
    // An iPhone also moves the page when the keyboard comes up.
    view.addEventListener("scroll", measure);

    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, [popUp, open]);
}
