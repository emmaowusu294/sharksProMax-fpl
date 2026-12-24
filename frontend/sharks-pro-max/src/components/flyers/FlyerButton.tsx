"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Sheet from "@/components/ui/Sheet";
import type { FlyerAnswer } from "@/lib/flyers/facts";
import FlyerPreview from "./FlyerPreview";

interface FlyerButtonProps {
  label: string;
  className: string;
  // The first part of the file name, such as "gameweek-16-winner".
  fileName: string;
  // Asks for the newest scores and makes the flyer from them.
  load: () => Promise<FlyerAnswer>;
  // Asked before you can share, for things that only a person knows.
  question?: string;
  // A reason not to make a flyer yet. It is shown when you press the button.
  stop?: string | null;
}

// A button that opens the preview of a flyer.
export default function FlyerButton({ label, className, fileName, load, question, stop = null }: FlyerButtonProps) {
  const [open, setOpen] = useState(false);
  // Counts how often it was opened, so every time starts with a new flyer.
  const [visit, setVisit] = useState(0);
  const [isStopped, setIsStopped] = useState(false);

  function press() {
    setIsStopped(stop !== null);
    if (stop !== null) return;

    setVisit(visit + 1);
    setOpen(true);
  }

  return (
    <>
      <button type="button" className={className} onClick={press}>
        {label}
      </button>

      {isStopped && stop && (
        <p role="alert" className="mt-2 text-[15px] font-semibold text-pink-dark">
          {stop}
        </p>
      )}

      {/* At the end of the page, away from the colours of the panel that the
          button is in. */}
      {visit > 0 &&
        createPortal(
          <Sheet label={label} open={open} onClose={() => setOpen(false)} quietClose>
            <FlyerPreview
              key={visit}
              title={label}
              fileName={fileName}
              load={load}
              question={question}
              onClose={() => setOpen(false)}
            />
          </Sheet>,
          document.body,
        )}
    </>
  );
}
