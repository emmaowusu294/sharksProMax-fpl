"use client";

import { useEffect, useRef } from "react";
import styles from "./sheet.module.css";

interface SheetProps {
  label: string;
  open: boolean;
  onClose: () => void;
  // When the sheet has a more important button than Close.
  quietClose?: boolean;
  children: React.ReactNode;
}

// A panel that slides up. The browser's own <dialog> keeps the keyboard inside
// it and closes it with Escape.
export default function Sheet({ label, open, onClose, quietClose, children }: SheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) sheet.current?.showModal();
    else sheet.current?.close();
  }, [open]);

  return (
    <dialog
      ref={sheet}
      className={styles.sheet}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        // A tap outside the paper lands on the dialog itself.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.paper}>
        {children}
        <button type="button" className={quietClose ? styles.quietClose : styles.close} onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
