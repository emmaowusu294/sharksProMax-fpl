import type { Metadata } from "next";
import Link from "next/link";
import CommunityCTA from "@/components/home/CommunityCTA";
import LeagueCodeHelp from "@/components/home/LeagueCodeHelp";
import PageContainer from "@/components/layout/PageContainer";
import PagePanel from "@/components/layout/PagePanel";
import PhoneSettings from "@/components/phone/PhoneSettings";

export const metadata: Metadata = { title: "Info" };

const STEPS = [
  "Pick your team in the official FPL game.",
  "Join our league there, then send us a request here.",
  "Play every gameweek and follow the table.",
];

// takesOff: these can lower your Sharks points.
const RULES = [
  {
    title: "Transfer costs",
    takesOff: true,
    text: "They count. If FPL takes 4 or 8 points for extra transfers, we take off the same.",
  },
  {
    title: "Triple Captain",
    takesOff: true,
    text: "Your captain counts twice, like in any other week. The third time does not count.",
  },
  {
    title: "Bench Boost",
    takesOff: true,
    text: "The points from your bench do not count.",
  },
  {
    title: "Wildcard and Free Hit",
    takesOff: false,
    text: "They do not change your score. Every point your team gets counts.",
  },
];

const QUESTIONS = [
  {
    title: "Who can win a gameweek?",
    text: "Only the people who are in that week. An admin confirms the list. Until then, nobody can win.",
  },
  {
    title: "What if two people have the same score?",
    text: "Then they share the place. If it is first place, they are joint winners.",
  },
  {
    title: "When is a score final?",
    text: "When FPL has checked the whole gameweek. Before that, bonus points and automatic substitutions can still change it.",
  },
  {
    title: "Who is in the month and season tables?",
    text: "Every member, also in the weeks you were not in. Weeks before you joined count as 0.",
  },
];

export default function InfoPage() {
  return (
    <main>
      <PagePanel title="How it works">
        <p className="max-w-[40ch]">
          Sharks Pro Max is a Fantasy Premier League community. We play in one league, with a few
          rules of our own.
        </p>
      </PagePanel>

      <PageContainer className="flex max-w-3xl flex-col gap-10">
        <section>
          <h2 className="text-[28px]">Start here</h2>
          <ol className="mt-3 overflow-hidden rounded-[4px_28px_4px_4px] bg-white">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-center gap-4 border-t border-line px-5 py-3.5 first:border-t-0">
                <span className="text-2xl font-black">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <Link href="/join" className="btn-primary mb-2 mt-4">
            Join Sharks Pro Max
          </Link>
          <LeagueCodeHelp />
        </section>

        <PhoneSettings />

        <section>
          <h2 className="text-[28px]">How we count</h2>
          <p className="mt-2">We start with your FPL points. Then we look at these:</p>
          <dl className="mt-4 flex flex-col gap-4">
            {RULES.map((rule) => (
              <div key={rule.title}>
                <dt className="flex flex-wrap items-center gap-2 text-lg font-extrabold">
                  {rule.title}
                  <span className={`rounded px-2 text-sm font-bold ${rule.takesOff ? "bg-pink" : "bg-lilac-deep"}`}>
                    {rule.takesOff ? "Takes points off" : "No change"}
                  </span>
                </dt>
                <dd>{rule.text}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 rounded-[4px_28px_4px_4px] bg-white px-5 py-4">
            <p className="font-extrabold">An example</p>
            <p className="mt-1">
              92 FPL points, minus 12 for the third captain, minus 4 for an extra transfer. That is{" "}
              <b>76 Sharks points</b>.
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-[28px]">Good to know</h2>
          <dl className="mt-3 flex flex-col gap-4">
            {QUESTIONS.map((question) => (
              <div key={question.title}>
                <dt className="text-lg font-extrabold">{question.title}</dt>
                <dd>{question.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <CommunityCTA />
      </PageContainer>
    </main>
  );
}
