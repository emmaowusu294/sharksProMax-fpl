"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { getFplLeagueManagers } from "@/lib/api";

import type { FplLeagueManager } from "@/lib/types";

interface FplManagerSelectProps {
  value: number;
  onChange: (entryId: number) => void;
}

export default function FplManagerSelect({
  value,
  onChange,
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
        className="font-bold"
      >
        FPL manager
      </label>

      {selectedManager && !isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex min-h-[52px] w-full items-center justify-between rounded-xl bg-cyan-pale px-4 py-2.5 text-left"
        >
          <div className="min-w-0">
            <p className="truncate font-bold">
              {selectedManager.teamName}
            </p>

            <p className="truncate text-sm text-purple-soft">
              {selectedManager.managerName}
            </p>
          </div>

          <span className="ml-4 font-bold underline">Change</span>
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
          className="field"
        />
      )}

      {isOpen && (
        <div className="absolute top-full z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-purple-soft bg-white shadow-xl">
          {loading ? (
            <p className="px-4 py-4 text-sm text-purple-soft">
              Loading FPL managers...
            </p>
          ) : loadError ? (
            <p className="px-4 py-4 font-semibold text-pink-dark">{loadError}</p>
          ) : filteredManagers.length > 0 ? (
            filteredManagers.map((manager) => (
              <button
                key={manager.entryId}
                type="button"
                onClick={() => handleSelect(manager)}
                className="flex w-full flex-col border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-lilac"
              >
                <span className="font-bold">
                  {manager.teamName}
                </span>

                <span className="text-sm text-purple-soft">
                  {manager.managerName}
                </span>
              </button>
            ))
          ) : (
            <p className="px-4 py-4 text-sm text-purple-soft">
              No matching FPL manager found.
            </p>
          )}
        </div>
      )}

      <p className="text-sm text-purple-soft">
        Search for your manager name or FPL team.
      </p>
    </div>
  );
}
