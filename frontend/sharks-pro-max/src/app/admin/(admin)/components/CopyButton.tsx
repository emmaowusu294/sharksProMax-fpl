"use client";

import { useEffect, useState } from "react";

interface CopyButtonProps {
  // What the button says.
  label: string;
  // What goes to the clipboard.
  text: string;
  className: string;
  disabled?: boolean;
  // A reason not to copy yet. It is shown when you press the button.
  stop?: string | null;
}

// Copies a text for WhatsApp.
export default function CopyButton({ label, text, className, disabled = false, stop = null }: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "blocked" | "stopped">("idle");

  // Another list, or a new reason: start again.
  useEffect(() => setStatus("idle"), [text, stop]);

  async function copy() {
    if (stop) {
      setStatus("stopped");
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      // Some browsers block copying, so show the text to copy by hand.
      setStatus("blocked");
    }
  }

  return (
    <div className="mt-4">
      <button type="button" className={`${className} w-full`} disabled={disabled} onClick={copy}>
        {status === "copied" ? "Copied ✓" : label}
      </button>

      {status === "stopped" && (
        <p role="alert" className="mt-2 text-[15px] font-semibold text-pink-dark">
          {stop}
        </p>
      )}

      {status === "blocked" && (
        <textarea
          readOnly
          value={text}
          rows={10}
          aria-label="Text to copy"
          onFocus={(event) => event.target.select()}
          className="mt-3 w-full rounded-xl border border-purple-soft bg-white p-3 text-base"
        />
      )}
    </div>
  );
}
