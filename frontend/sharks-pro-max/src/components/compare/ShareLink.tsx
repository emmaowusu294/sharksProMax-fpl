"use client";

import { useState } from "react";

// The site on a Home Screen has no address bar, so people need a button.
export default function ShareLink() {
  const [status, setStatus] = useState<string | null>(null);

  async function share() {
    const url = window.location.href;
    setStatus(null);

    try {
      if (navigator.share) {
        await navigator.share({ url });
      } else {
        await navigator.clipboard.writeText(url);
        setStatus("Link copied.");
      }
    } catch (problem) {
      // Closing the share menu is not a problem.
      if (problem instanceof Error && problem.name === "AbortError") return;
      setStatus("Sharing did not work. Copy the address of this page instead.");
    }
  }

  return (
    <div>
      <button type="button" className="btn-secondary w-full sm:w-auto" onClick={share}>
        Share this link
      </button>
      <p role="status" className="mt-2 text-[15px] text-purple-soft empty:hidden">
        {status}
      </p>
    </div>
  );
}
