"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { matchesSearch } from "@/lib/names";
import { useRoomAboveKeyboard } from "@/lib/useRoomAboveKeyboard";
import styles from "./picker.module.css";
import sheet from "./sheet.module.css";

export interface Option<T> {
  value: T;
  title: string;
  // Small, below the title. The search looks here too.
  sub?: string;
  // Options with the same group stand together under one heading.
  group?: string;
}

interface PickerProps<T> {
  // What you choose, such as "Pick your team". It is also the title.
  label: string;
  value: T | null;
  options: Option<T>[];
  onPick: (value: T) => void;
  // Shows a search box. The word is what you search for, such as "team".
  search?: string;
  // In the field while nothing is chosen.
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

// A field that opens our own list, instead of the one of the phone.
export default function Picker<T extends string | number>(props: PickerProps<T>) {
  const { label, value, options, onPick, placeholder = label, disabled, className = "" } = props;
  const [open, setOpen] = useState(false);
  // Counts how often it was opened, so every time starts without a search.
  const [visit, setVisit] = useState(0);
  const finish = useRef<(() => void) | null>(null);

  // The pop-up is a step in the history of the browser, so the back button of a
  // phone closes it and does not leave the page.
  function show() {
    window.history.pushState(null, "", window.location.href);

    const end = () => {
      window.removeEventListener("popstate", end);
      finish.current = null;
      setOpen(false);
    };
    window.addEventListener("popstate", end);
    finish.current = end;

    setVisit(visit + 1);
    setOpen(true);
  }

  const close = useCallback((then?: () => void) => {
    const end = finish.current;
    if (!end) return;

    setOpen(false);
    // "then" may open another address, so it waits until we are one step back.
    const last = () => {
      window.removeEventListener("popstate", last);
      clearTimeout(timer);
      end();
      then?.();
    };
    window.addEventListener("popstate", last);
    // For a browser that does not tell us.
    const timer = setTimeout(last, 500);
    finish.current = null;
    window.history.back();
  }, []);

  useEffect(() => () => {
    if (finish.current) window.removeEventListener("popstate", finish.current);
  }, []);

  const chosen = options.find((option) => option.value === value);

  return (
    <>
      <button
        type="button"
        className={`field ${styles.field} ${className}`}
        aria-haspopup="dialog"
        aria-label={chosen ? `${label}: ${chosen.title}${chosen.sub ? `, ${chosen.sub}` : ""}` : label}
        disabled={disabled}
        onClick={show}
      >
        <span>
          <b dir="auto">{chosen?.title ?? placeholder}</b>
          {chosen?.sub && <small dir="auto">{chosen.sub}</small>}
        </span>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="m3 6 5 5 5-5" />
        </svg>
      </button>

      {/* At the end of the page, away from the colours of the panel that the
          field is in. */}
      {visit > 0 &&
        createPortal(
          <PopUp
            key={visit}
            {...props}
            open={open}
            onClose={close}
            onPick={(next) => close(() => next !== value && onPick(next))}
          />,
          document.body,
        )}
    </>
  );
}

interface PopUpProps<T> extends PickerProps<T> {
  open: boolean;
  onClose: () => void;
}

function PopUp<T extends string | number>({ label, value, options, onPick, search, open, onClose }: PopUpProps<T>) {
  const [text, setText] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLInputElement>(null);
  useRoomAboveKeyboard(dialog, open);

  const found = useMemo(
    () => options.filter((option) => matchesSearch(text, option.title, option.sub ?? "")),
    [options, text],
  );
  // The Tab key stops at one row. The arrow keys do the rest.
  const stop = found.some((option) => option.value === value) ? value : found[0]?.value;

  useEffect(() => {
    if (!open) {
      dialog.current?.close();
      return;
    }

    dialog.current?.showModal();
    // Start at the chosen row, and never in the search box: that would open the
    // keyboard before anybody asked for it.
    const row = list.current?.querySelector<HTMLElement>('[tabindex="0"]');
    row?.focus({ preventScroll: true });
    if (row && list.current) {
      list.current.scrollTop = row.offsetTop - (list.current.clientHeight - row.offsetHeight) / 2;
    }
  }, [open]);

  // Other results start at the top again.
  useEffect(() => {
    if (text) list.current?.scrollTo(0, 0);
  }, [text]);

  function moveWithKeys(event: React.KeyboardEvent) {
    const rows = Array.from(list.current?.querySelectorAll<HTMLElement>("button[data-row]") ?? []);
    const here = rows.indexOf(document.activeElement as HTMLElement);
    const isInBox = document.activeElement === box.current;
    const next = {
      ArrowDown: here + 1,
      ArrowUp: here - 1,
      Home: isInBox ? NaN : 0,
      End: isInBox ? NaN : rows.length - 1,
      // Only leaves the box, which also closes the keyboard of a phone.
      Enter: isInBox ? 0 : NaN,
    }[event.key];

    if (next !== undefined && !Number.isNaN(next)) {
      event.preventDefault();
      if (next < 0 && search) box.current?.focus();
      else rows[Math.min(Math.max(next, 0), rows.length - 1)]?.focus();
      return;
    }

    // Typing on a row goes to the search box.
    const isLetter = event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (here !== -1 && isLetter) box.current?.focus();
  }

  return (
    <dialog
      ref={dialog}
      className={`${sheet.sheet} ${styles.dialog}`}
      aria-label={label}
      onClose={() => onClose()}
      onKeyDown={moveWithKeys}
      onClick={(event) => {
        // A tap outside the paper lands on the dialog itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {/* With a search box it keeps its height, so it does not jump with every
          letter. */}
      <div className={styles.paper} data-tall={(search && options.length > 6) || undefined}>
        <div className={styles.head}>
          <h2>{label}</h2>
          <button type="button" className={styles.x} aria-label="Close" onClick={() => onClose()}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {search && (
          <div className={styles.search}>
            <input
              ref={box}
              type="search"
              className="field"
              value={text}
              placeholder={`Search ${search} or person`}
              aria-label={`Search ${search} or person`}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              onChange={(event) => setText(event.target.value)}
            />
            <p role="status" className="sr-only">
              {text && `${found.length} found`}
            </p>
          </div>
        )}

        <div ref={list} className={styles.list}>
          {found.map((option, index) => (
            <Fragment key={option.value}>
              {option.group && option.group !== found[index - 1]?.group && <h3>{option.group}</h3>}
              <button
                type="button"
                data-row
                tabIndex={option.value === stop ? 0 : -1}
                aria-current={option.value === value || undefined}
                onClick={() => onPick(option.value)}
              >
                <span>
                  <b dir="auto">{option.title}</b>
                  {option.sub && <small dir="auto">{option.sub}</small>}
                </span>
                {option.value === value && (
                  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                )}
              </button>
            </Fragment>
          ))}

          {found.length === 0 && (
            <div className={styles.none}>
              <p>No {search ?? "result"} found</p>
              {text && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setText("");
                    box.current?.focus();
                  }}
                >
                  Clear search
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
