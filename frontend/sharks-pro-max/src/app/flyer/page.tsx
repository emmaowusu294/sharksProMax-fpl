import type { Metadata } from "next";
import { Suspense } from "react";
import FlyerMaker from "@/components/flyers/FlyerMaker";

export const metadata: Metadata = {
  title: "Create a flyer",
  description: "Turn a story of the week into a picture for WhatsApp.",
};

// What to start with is in the address, and only the browser knows it.
export default function FlyerPage() {
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <FlyerMaker />
    </Suspense>
  );
}
