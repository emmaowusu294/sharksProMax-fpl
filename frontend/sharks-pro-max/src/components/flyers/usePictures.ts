import { useEffect, useRef, useState } from "react";
import type { Flyer } from "@/lib/flyers/facts";
import type { Shape } from "@/lib/flyers/pieces";

export interface Picture {
  flyer: Flyer;
  file: File;
  url: string;
}

// Draws a flyer in both sizes, the one on the screen first. Both are ready
// before you tap Share: a phone only opens its share menu right after a tap, so
// there is no time to draw then.
export function usePictures(flyer: Flyer | null, fileName: string, shape: Shape) {
  const [normal, setNormal] = useState<Picture | null>(null);
  const [tall, setTall] = useState<Picture | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  const first = useRef(shape);
  first.current = shape;

  useEffect(() => {
    if (!flyer) return;
    let isGone = false;
    setHasFailed(false);

    async function make(wanted: Flyer) {
      try {
        // The part that draws is only downloaded on this page.
        const { drawFlyer } = await import("@/lib/flyers/draw");
        const order: Shape[] = first.current === "tall" ? ["tall", "normal"] : ["normal", "tall"];

        for (const size of order) {
          if (isGone) return;
          const blob = await drawFlyer(wanted, size);
          if (isGone) return;

          const end = blob.type === "image/png" ? "png" : "jpg";
          const file = new File([blob], `sharks-${fileName}${size === "tall" ? "-status" : ""}.${end}`, { type: blob.type });
          const picture = { flyer: wanted, file, url: URL.createObjectURL(file) };
          (size === "tall" ? setTall : setNormal)(picture);
        }
      } catch (problem) {
        console.warn("This flyer could not be drawn.", problem);
        if (!isGone) setHasFailed(true);
      }
    }

    make(flyer);
    return () => {
      isGone = true;
    };
  }, [flyer, fileName]);

  // Gives the memory back when another picture has taken the place.
  useEffect(() => () => forget(normal), [normal]);
  useEffect(() => () => forget(tall), [tall]);

  const picture = shape === "tall" ? tall : normal;
  return {
    // The old picture stays until the new one is there, so nothing blinks.
    picture,
    isReady: picture !== null && picture.flyer === flyer,
    hasFailed,
  };
}

const forget = (picture: Picture | null) => {
  if (picture) URL.revokeObjectURL(picture.url);
};
