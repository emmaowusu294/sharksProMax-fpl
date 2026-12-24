import type { Metadata } from "next";
import { Suspense } from "react";
import CompareView from "@/components/compare/CompareView";

export const metadata: Metadata = {
  title: "Compare two teams",
  description: "See which players make the difference between two teams.",
};

// The teams and the gameweek are in the address, and only the browser knows it.
export default function ComparePage() {
  return (
    <Suspense>
      <CompareView />
    </Suspense>
  );
}
