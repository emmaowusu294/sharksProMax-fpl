"use client";

import { createContext, useContext } from "react";
import type { Gameweek } from "@/lib/types";

interface GameweekContextValue {
  currentGameweek: Gameweek | null;
}

const GameweekContext = createContext<GameweekContextValue>({
  currentGameweek: null,
});

interface GameweekProviderProps {
  children: React.ReactNode;
  currentGameweek: Gameweek | null;
}

export function GameweekProvider({
  children,
  currentGameweek,
}: GameweekProviderProps) {
  return (
    <GameweekContext.Provider value={{ currentGameweek }}>
      {children}
    </GameweekContext.Provider>
  );
}

export function useGameweek() {
  return useContext(GameweekContext);
}
