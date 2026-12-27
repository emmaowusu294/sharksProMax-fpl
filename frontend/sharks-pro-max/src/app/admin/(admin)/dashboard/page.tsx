import Link from "next/link";
import NotificationTest from "../components/NotificationTest";

const PAGES = [
  {
    href: "/admin/entries",
    title: "Weekly entries",
    text: "Tick who is in for a gameweek.",
  },
  {
    href: "/admin/members",
    title: "Members",
    text: "Approve requests and remove members.",
  },
  {
    href: "/admin/results",
    title: "Results",
    text: "See how scores were worked out, copy them for WhatsApp, and save finished gameweeks.",
  },
];

export default function AdminDashboardPage() {
  return (
    <>
      <h1 className="text-[28px]">Admin</h1>

      <div className="mt-6 flex flex-col gap-3">
        {PAGES.map((page) => (
          <Link key={page.href} href={page.href} className="rounded-xl bg-white p-5">
            <h2 className="text-lg">{page.title} →</h2>
            <p className="mt-1 text-[15px] text-purple-soft">{page.text}</p>
          </Link>
        ))}
        <NotificationTest />
      </div>
    </>
  );
}
