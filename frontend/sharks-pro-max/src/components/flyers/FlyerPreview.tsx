"use client";

import { useEffect, useRef, useState } from "react";
import Tabs from "@/components/ui/Tabs";
import type { Shape } from "@/lib/flyers/draw";
import type { FlyerAnswer } from "@/lib/flyers/facts";
import { canShare, download, share } from "@/lib/flyers/share";
import styles from "./flyers.module.css";

interface FlyerPreviewProps {
  title: string;
  fileName: string;
  load: () => Promise<FlyerAnswer>;
  question?: string;
  onClose: () => void;
}

interface Picture {
  file: File;
  url: string;
}

const SHAPES: { value: Shape; label: string }[] = [
  { value: "normal", label: "For the group" },
  { value: "tall", label: "For Status" },
];

// First you see the picture, then you can share or download it.
export default function FlyerPreview({ title, fileName, load, question, onClose }: FlyerPreviewProps) {
  const [shape, setShape] = useState<Shape>("normal");
  const [pictures, setPictures] = useState<Partial<Record<Shape, Picture>>>({});
  // Why there is no flyer.
  const [why, setWhy] = useState<string | null>(null);
  const [isSure, setIsSure] = useState(!question);
  const [message, setMessage] = useState<string | null>(null);

  // Only the first one counts. A refresh of the page behind must not change
  // the flyer you are looking at.
  const firstLoad = useRef(load);

  useEffect(() => {
    let isGone = false;
    const urls: string[] = [];

    async function make() {
      try {
        // The part that draws is only downloaded when somebody wants a flyer.
        const [answer, { drawFlyer }] = await Promise.all([firstLoad.current(), import("@/lib/flyers/draw")]);

        if (!answer.flyer) {
          if (!isGone) setWhy(answer.why);
          return;
        }

        // Both are ready before you tap Share. A phone only opens its share
        // menu right after a tap, so there is no time to draw then.
        for (const { value } of SHAPES) {
          const blob = await drawFlyer(answer.flyer, value);
          if (isGone) return;

          const end = blob.type === "image/png" ? "png" : "jpg";
          const name = `sharks-${fileName}${value === "tall" ? "-status" : ""}.${end}`;
          const file = new File([blob], name, { type: blob.type });
          const url = URL.createObjectURL(file);
          urls.push(url);
          setPictures((before) => ({ ...before, [value]: { file, url } }));
        }
      } catch (problem) {
        if (!isGone) setWhy(problem instanceof Error ? problem.message : "Something went wrong.");
      }
    }

    make();

    return () => {
      isGone = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [fileName]);

  if (why) {
    return (
      <>
        <h2 className="pr-6 text-[24px]">No flyer yet</h2>
        <p role="status" className="mt-2">
          {why}
        </p>
      </>
    );
  }

  const picture = pictures[shape];
  const canSend = picture !== undefined && canShare(picture.file);

  async function send() {
    if (picture && (await share(picture.file)) === "failed") {
      setMessage("Sharing did not work. Please download the picture instead.");
    }
  }

  function save() {
    if (!picture) return;
    download(picture.file, picture.url);
    setMessage("Downloaded. Look in your photos or downloads.");
  }

  return (
    <>
      <h2 className="pr-6 text-[24px]">{title}</h2>

      <div className="mt-3">
        <Tabs
          label="Size"
          tabs={SHAPES}
          selected={shape}
          onSelect={(next) => {
            setMessage(null);
            setShape(next);
          }}
        />
      </div>

      <div className={styles.stage}>
        {picture ? (
          // The key makes each picture arrive softly.
          <img key={picture.url} src={picture.url} alt={`Preview: ${title}`} className={styles.picture} data-shape={shape} />
        ) : (
          <div className={`skeleton ${styles.picture}`} data-shape={shape} role="status" aria-label="Making the flyer" />
        )}
      </div>

      {!isSure ? (
        <div className="mt-3 text-center">
          <p className="font-bold">{question}</p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Not yet
            </button>
            <button type="button" className="btn-primary" disabled={!picture} onClick={() => setIsSure(true)}>
              Yes, all in
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          {canSend && (
            <button type="button" className="btn-primary flex-1" onClick={send}>
              Share
            </button>
          )}
          <button
            type="button"
            className={`${canSend ? "btn-secondary" : "btn-primary"} flex-1`}
            disabled={!picture}
            onClick={save}
          >
            Download
          </button>
        </div>
      )}

      {message && (
        <p role="status" className="mt-2 text-center text-[15px] text-purple-soft">
          {message}
        </p>
      )}
    </>
  );
}
