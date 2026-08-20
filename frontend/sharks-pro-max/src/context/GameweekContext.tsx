"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { getCurrentGameweek, type Gameweek } from "@/lib/api";

interface GameweekContextValue {
  gameweek: Gameweek | null;
  isLoading: boolean;
}

const GameweekContext = createContext<GameweekContextValue | undefined>(
  undefined,
);

export function GameweekProvider({ children }: { children: ReactNode }) {
  const [gameweek, setGameweek] = useState<Gameweek | null>(null);

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadGameweek() {
      try {
        const currentGameweek = await getCurrentGameweek();

        setGameweek(currentGameweek);
      } catch (error) {
        console.error("Failed to load gameweek:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadGameweek();
  }, []);

  return (
    <GameweekContext.Provider
      value={{
        gameweek,
        isLoading,
      }}
    >
      {children}
    </GameweekContext.Provider>
  );
}

export function useGameweek() {
  const context = useContext(GameweekContext);

  if (!context) {
    throw new Error("useGameweek must be used inside GameweekProvider");
  }

  return context;
}
