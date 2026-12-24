import type { Metadata } from "next";

export const metadata: Metadata = { title: "Winners" };

export default function WinnersLayout({ children }: { children: React.ReactNode }) {
  return children;
}
