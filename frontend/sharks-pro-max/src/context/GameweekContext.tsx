"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { getCurrentGameweek } from "@/lib/api";
import type { Gameweek } from "@/lib/types";

interface GameweekContextValue {
  currentGameweek: Gameweek | null;
  reloadGameweek: () => Promise<Gameweek>;
}

const GameweekContext = createContext<GameweekContextValue>({
  currentGameweek: null,
  reloadGameweek: getCurrentGameweek,
});

interface GameweekProviderProps {
  children: React.ReactNode;
  serverGameweek: Gameweek | null;
}

export function GameweekProvider({
  children,
  serverGameweek,
}: GameweekProviderProps) {
  // The server normally gives us the gameweek with the page.
  // If that failed, we ask again from the browser and keep the answer here.
  const [reloaded, setReloaded] = useState<Gameweek | null>(null);

  const reloadGameweek = useCallback(async () => {
    const gameweek = await getCurrentGameweek();
    setReloaded(gameweek);
    return gameweek;
  }, []);

  return (
    <GameweekContext.Provider
      value={{ currentGameweek: reloaded ?? serverGameweek, reloadGameweek }}
    >
      {children}
    </GameweekContext.Provider>
  );
}

export function useGameweek() {
  return useContext(GameweekContext);
}
