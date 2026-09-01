"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { getFplLeagueManagers } from "@/lib/api";

import type { FplLeagueManager } from "@/lib/types";

interface FplManagerSelectProps {
  value: number;
  onChange: (entryId: number) => void;
  error?: string;
}

export default function FplManagerSelect({
  value,
  onChange,
  error,
}: FplManagerSelectProps) {
  const [managers, setManagers] = useState<FplLeagueManager[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadManagers() {
      try {
        setLoading(true);
        setLoadError(null);

        const data = await getFplLeagueManagers();

        setManagers(data);
      } catch {
        setLoadError("We couldn't load the FPL managers. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    loadManagers();
  }, []);

  const filteredManagers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return managers;
    }

    return managers.filter(
      (manager) =>
        manager.managerName.toLowerCase().includes(query) ||
        manager.teamName.toLowerCase().includes(query),
    );
  }, [managers, searchQuery]);

  const selectedManager = managers.find((manager) => manager.entryId === value);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  function handleSelect(manager: FplLeagueManager) {
    onChange(manager.entryId);

    setSearchQuery("");

    setIsOpen(false);
  }

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <label
        htmlFor="fpl-manager-search"
        className="text-sm font-medium text-ink"
      >
        FPL manager
      </label>

      {selectedManager && !isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex w-full items-center justify-between rounded-xl border border-cyan/40 bg-bg-raised px-4 py-3 text-left"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">
              {selectedManager.teamName}
            </p>

            <p className="truncate text-xs text-ink-muted">
              {selectedManager.managerName}
            </p>
          </div>

          <span className="ml-4 text-xs font-semibold text-cyan">Change</span>
        </button>
      ) : (
        <input
          id="fpl-manager-search"
          type="search"
          value={searchQuery}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setSearchQuery(event.target.value);
            setIsOpen(true);
          }}
          placeholder="Search your name or FPL team..."
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "fpl-manager-error" : undefined}
          className="w-full rounded-xl border border-line bg-bg-raised px-4 py-3 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-cyan/50"
        />
      )}

      {isOpen && (
        <div className="absolute top-full z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-line bg-bg-surface shadow-xl">
          {loading ? (
            <p className="px-4 py-4 text-sm text-ink-muted">
              Loading FPL managers...
            </p>
          ) : loadError ? (
            <p className="px-4 py-4 text-sm text-danger">{loadError}</p>
          ) : filteredManagers.length > 0 ? (
            filteredManagers.map((manager) => (
              <button
                key={manager.entryId}
                type="button"
                onClick={() => handleSelect(manager)}
                className="flex w-full flex-col border-b border-line px-4 py-3 text-left transition last:border-b-0 hover:bg-bg-raised"
              >
                <span className="font-semibold text-ink">
                  {manager.teamName}
                </span>

                <span className="text-sm text-ink-muted">
                  {manager.managerName}
                </span>
              </button>
            ))
          ) : (
            <p className="px-4 py-4 text-sm text-ink-muted">
              No matching FPL manager found.
            </p>
          )}
        </div>
      )}

      {error && (
        <p id="fpl-manager-error" className="text-xs text-danger">
          {error}
        </p>
      )}

      <p className="text-xs text-ink-faint">
        Search for your manager name or FPL team.
      </p>
    </div>
  );
}
