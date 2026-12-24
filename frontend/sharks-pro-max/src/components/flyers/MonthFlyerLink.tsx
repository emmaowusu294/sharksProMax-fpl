import Link from "next/link";
import { flyerAddress } from "@/lib/flyers/address";
import { whyNoMonthFlyer } from "@/lib/flyers/facts";
import type { PeriodLeaderboard } from "@/lib/types";

// To the flyer of the manager of the month, or why there is none yet.
export default function MonthFlyerLink({ board }: { board: PeriodLeaderboard }) {
  const why = whyNoMonthFlyer(board);

  return why ? (
    <p className="text-[15px] text-purple-soft">{why}</p>
  ) : (
    <Link href={flyerAddress({ story: "month", month: board.title })} className="btn-secondary w-full">
      Create a flyer
    </Link>
  );
}
