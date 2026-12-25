import { useLayoutEffect, useState } from "react";
import { findUnseen } from "./order";

// Which of these stories this phone shows for the first time. From now on it
// remembers them. Before the browser draws, so the marks push nothing down.
export function useUnseen(ids: string[]): string[] {
  const [unseen, setUnseen] = useState<string[]>([]);
  const all = ids.join(" ");

  useLayoutEffect(() => {
    const fresh = all ? findUnseen(all.split(" ")) : [];
    if (fresh.length > 0) setUnseen((before) => [...before, ...fresh]);
  }, [all]);

  return unseen;
}
