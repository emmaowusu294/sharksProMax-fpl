"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import ErrorState from "@/components/ui/ErrorState";
import GameweekPicker from "@/components/ui/GameweekPicker";
import MonthPicker from "@/components/ui/MonthPicker";
import Picker, { type Option } from "@/components/ui/Picker";
import Tabs from "@/components/ui/Tabs";
import TeamPicker from "@/components/ui/TeamPicker";
import { flyerAddress, readAddress, type FlyerWish } from "@/lib/flyers/address";
import { findChoice, findDesign, listChoices, makeFlyer, nameFile, type Choice } from "@/lib/flyers/choices";
import type { Design, Flyer } from "@/lib/flyers/facts";
import { loadFlyers } from "@/lib/flyers/load";
import type { Shape } from "@/lib/flyers/pieces";
import { canShare, download, share } from "@/lib/flyers/share";
import { plain } from "@/lib/stories/you";
import { useLoad } from "@/lib/useLoad";
import { useMyTeam } from "@/lib/useMyTeam";
import styles from "./flyers.module.css";
import { usePitch } from "./usePitch";
import { usePictures } from "./usePictures";

const SIZES: { value: Shape; label: string }[] = [
  { value: "normal", label: "For the group" },
  { value: "tall", label: "For Status" },
];

const DESIGNS: { value: Design; label: string }[] = [
  { value: "number", label: "Number" },
  { value: "headline", label: "Headline" },
  { value: "versus", label: "Versus" },
  { value: "pitch", label: "Pitch" },
];

// After this long away, the scores may have changed.
const ONE_MINUTE = 60_000;

// Three steps on one screen, with the flyer always in view. You choose, and the
// app writes the words, so every flyer is true.
export default function FlyerMaker() {
  const params = useSearchParams();
  const router = useRouter();
  const { myTeam, hasLooked, saveMyTeam } = useMyTeam();

  const [wish, setWish] = useState(() => readAddress(params));
  const [design, setDesign] = useState<Design | null>(null);
  // null: the flyer decides, see makePitchFlyer.
  const [bench, setBench] = useState<boolean | null>(null);
  const [shape, setShape] = useState<Shape>("normal");
  // The gameweek for which an admin said that all the entries are in.
  const [sureOf, setSureOf] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const { gameweek, other, month, deadline } = wish;
  const teamId = wish.team ?? myTeam;
  const isMe = teamId === myTeam;
  const wantsDeadline = wish.story === "deadline";
  // The story of the link stays in the list, also after another choice.
  const [linked] = useState(wish.story);

  const load = useCallback(
    async () => (hasLooked ? loadFlyers({ gameweek, teamId, other, month, deadline, wantsDeadline, story: linked }) : null),
    [hasLooked, gameweek, teamId, other, month, deadline, wantsDeadline, linked],
  );
  const { data, setData, error, loading, reload } = useLoad(load);
  useFreshData(load, setData);

  const choices = useMemo(() => (data ? listChoices(data, isMe, wish.story) : []), [data, isMe, wish.story]);
  const { choice, isOther } = useMemo(() => findChoice(choices, wish.story), [choices, wish.story]);
  const chosen = choice && !("answer" in choice) ? findDesign(choice, design) : null;
  const { pitch, why: whyNoPlayers } = usePitch(
    choice && !("answer" in choice) && chosen === "pitch" ? choice.pitch : null, data, bench, reload,
  );
  const answer = useMemo(() => (choice ? makeFlyer(choice, design, pitch) : null), [choice, design, pitch]);

  const flyer = answer?.flyer ?? null;
  const fileName = choice && flyer ? nameFile(choice, flyer) : "";
  const { picture, isReady, hasFailed } = usePictures(flyer, fileName, shape);

  // Keeps the choice in the address, for the back button and a refresh.
  function change(next: FlyerWish) {
    const all = { ...wish, ...next };
    setWish(all);
    setMessage(null);
    window.history.replaceState(null, "", flyerAddress(all));
  }

  // While another gameweek is loading, the old one must not be shared.
  const canSend = isReady && !loading;
  const needsAnswer = data?.isAdmin === true && choice?.id === "winner" && flyer !== null && sureOf !== data.board.gameweekId;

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

  const why = answer?.why ?? whyNoPlayers ?? (hasFailed ? "This phone could not draw the flyer. Please try another design." : null);
  const isBusy = loading || (choice !== null && answer === null && !why) || (flyer !== null && !isReady && !hasFailed);

  return (
    <main>
      <header className={`${styles.bar} on-purple`}>
        <div>
          <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="m14.500 5-7 7 7 7" />
            </svg>
            Back
          </button>
          <h1>Create a flyer</h1>
        </div>
      </header>

      {!data && !loading && error ? (
        <div className="container-content py-6">
          <ErrorState description={error} onRetry={reload} />
        </div>
      ) : (
        <div className={styles.maker}>
          <section className={styles.stage} aria-label="Preview" aria-busy={isBusy}>
            {data && why ? (
              <div className={styles.none} role="status">
                <h2>No flyer yet</h2>
                <p>{why}</p>
              </div>
            ) : data && !choice ? (
              <div className={styles.none} role="status">
                <h2>No stories yet</h2>
                <p>They come with the first scores. Please try another gameweek.</p>
              </div>
            ) : picture ? (
              // The words of the flyer, for people who cannot see it.
              <img src={picture.url} alt={describe(choice, picture.flyer)} data-shape={shape} data-old={isBusy || undefined} />
            ) : (
              <div className={`skeleton ${styles.waiting}`} data-shape={shape} role="status" aria-label="Making the flyer" />
            )}
          </section>

          <div className={styles.steps}>
            <section aria-labelledby="step-story">
              <div className={styles.top}>
                <h2 id="step-story">1. Story</h2>
                {data && choice?.id === "month" && data.month ? (
                  <MonthPicker
                    value={data.month.title}
                    months={data.months}
                    onChange={(next) => change({ story: "month", month: next })}
                    className={styles.when}
                  />
                ) : (
                  data &&
                  choice?.id !== "deadline" && (
                    <GameweekPicker
                      value={gameweek ?? data.newest}
                      max={data.newest}
                      onChange={(next) => change({ gameweek: next, story: choice?.id ?? null, month: null })}
                      className={styles.when}
                    />
                  )
                )}
              </div>
              <div className={styles.fields}>
                <Picker
                  label="Story"
                  placeholder={data ? "Choose a story" : "One moment..."}
                  value={choice?.id ?? null}
                  options={makeOptions(choices, isMe, data?.member?.teamName)}
                  disabled={choices.length === 0}
                  onPick={(id) => {
                    setDesign(null);
                    setBench(null);
                    change({ story: id });
                  }}
                />
                {data && hasLooked && !teamId && choice?.id !== "deadline" && (
                  <TeamPicker
                    label="Which team is yours?"
                    people={data.board.entries.filter((entry) => !entry.hasLeft)}
                    value={null}
                    onPick={(id) => {
                      saveMyTeam(id);
                      setDesign(null);
                      change({ story: "my-week" });
                    }}
                  />
                )}
              </div>
              {isOther && (
                <p role="status" className={styles.note}>
                  That story is not in this gameweek.
                </p>
              )}
            </section>

            <section aria-labelledby="step-design">
              <div className={styles.design}>
                <h2 id="step-design">2. Design</h2>
                {chosen === "pitch" && !why && (
                  <label className={styles.switch}>
                    Show bench
                    <input
                      type="checkbox"
                      role="switch"
                      checked={bench ?? (flyer?.kind === "pitch" && flyer.bench !== null)}
                      onChange={(event) => setBench(event.target.checked)}
                    />
                  </label>
                )}
              </div>
              {choice && chosen && (choice.designs.length > 1 || chosen === "pitch") ? (
                <Tabs
                  label="Design"
                  tabs={DESIGNS.filter(({ value }) => choice.designs.some((item) => item === value))}
                  selected={chosen}
                  onSelect={setDesign}
                />
              ) : (
                <p className={styles.only}>{choice ? "This one has its own design." : "One moment..."}</p>
              )}
            </section>

            <section aria-labelledby="step-size">
              <h2 id="step-size">3. Size</h2>
              <Tabs label="Size" tabs={SIZES} selected={shape} onSelect={setShape} />
            </section>

            {needsAnswer ? (
              <div className={styles.question}>
                <p>Are all the entries in? A late entry can change the winner.</p>
                <div>
                  <Link href="/admin/entries" className="btn-secondary">
                    Not yet
                  </Link>
                  <button type="button" className="btn-primary" disabled={!canSend} onClick={() => setSureOf(data.board.gameweekId)}>
                    Yes, all in
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.send}>
                {picture && canShare(picture.file) && (
                  <button type="button" className="btn-primary" disabled={!canSend} onClick={send}>
                    Share
                  </button>
                )}
                <button
                  type="button"
                  className={picture && canShare(picture.file) ? "btn-secondary" : "btn-primary"}
                  disabled={!canSend}
                  onClick={save}
                >
                  Download
                </button>
              </div>
            )}

            {message && (
              <p role="status" className={styles.note}>
                {message}
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function makeOptions(choices: Choice[], isMe: boolean, teamName = ""): Option<string>[] {
  const groups = { mine: isMe ? "About me" : `About ${teamName}`, week: "This week", league: "The league" };
  return choices.map((choice) => ({ value: choice.id, title: choice.title, sub: choice.detail, group: groups[choice.group] }));
}

function describe(choice: Choice | null, flyer: Flyer): string {
  const { label } = flyer;
  if (flyer.kind === "pitch") {
    const players = flyer.lines.flat().map(({ name, value }) => `${name} ${value}`).join(", ");
    return `Flyer for ${label}. ${plain(`${flyer.headline} ${flyer.detail}`).trim()} ${players}.`;
  }
  return choice ? `Flyer for ${label}. ${choice.title.replace(/\.$/, "")}. ${choice.detail}` : `Flyer for ${label}`;
}

// Back after a minute or more: ask for the newest scores, without a word.
function useFreshData<T>(load: () => Promise<T>, onNew: (data: T) => void) {
  const latest = useRef(load);
  latest.current = load;

  useEffect(() => {
    let left = Date.now();

    async function look() {
      if (document.hidden) {
        left = Date.now();
        return;
      }
      if (Date.now() - left < ONE_MINUTE) return;
      left = Date.now();

      const asked = latest.current;
      const data = await asked().catch(() => null);
      // Somebody may have chosen another gameweek by now.
      if (data !== null && asked === latest.current) onNew(data);
    }

    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [onNew]);
}
