import Link from "next/link";
import PageContainer from "@/components/layout/PageContainer";
import { FaWhatsapp } from "react-icons/fa";

const STEPS = [
  "Pick your team in the official FPL game",
  "Play every gameweek",
  "Check the leaderboard here",
  "Talk tactics with the community",
];

export default function InfoPage() {
  return (
    <PageContainer className="flex flex-col gap-12 py-6 sm:py-10">
      <div>
        <span className="eyebrow text-cyan">Info</span>

        <h1 className="font-display mt-2 text-3xl font-bold text-ink sm:text-4xl">
          What is Sharks Pro Max?
        </h1>

        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted">
          Sharks Pro Max is a Fantasy Premier League community. We play in the
          same FPL league and follow the table together, gameweek after
          gameweek.
        </p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold text-ink">
          How it works
        </h2>

        <ol className="surface-card flex flex-col divide-y divide-line px-5">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-4 py-4">
              <span className="scoreboard-digit shrink-0 text-sm font-bold text-cyan">
                {String(i + 1).padStart(2, "0")}
              </span>

              <span className="text-[15px] text-ink">{step}</span>
            </li>
          ))}
        </ol>

        <Link href="/join" className="btn-primary self-start">
          Join Sharks Pro Max
        </Link>
      </section>

      <section className="surface-card flex flex-col items-center gap-3 px-6 py-10 text-center">
        <h2 className="font-display text-xl font-bold text-ink">Community</h2>

        <p className="max-w-sm text-sm text-ink-muted">
          Join fellow managers to talk tactics and follow the competition.
        </p>

        <a
          href="https://chat.whatsapp.com/KBxt1swn6LrKkQ7qt8tI0Y"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary mt-2 inline-flex items-center gap-2"
        >
          <FaWhatsapp className="h-5 w-5" aria-hidden="true" />
          Join on WhatsApp
        </a>
      </section>
    </PageContainer>
  );
}
