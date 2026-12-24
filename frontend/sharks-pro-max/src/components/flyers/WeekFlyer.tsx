import { makeWeekFlyer, type WeekData } from "@/lib/flyers/facts";
import FlyerButton from "./FlyerButton";

interface WeekFlyerProps {
  entryId: number;
  isMe: boolean;
  className: string;
  load: () => Promise<WeekData>;
}

// The card of one team for the newest gameweek.
export default function WeekFlyer({ entryId, isMe, className, load }: WeekFlyerProps) {
  return (
    <FlyerButton
      key={entryId}
      label={isMe ? "Share my week" : "Share this week"}
      className={className}
      fileName={`week-of-team-${entryId}`}
      load={async () => makeWeekFlyer(await load(), isMe)}
    />
  );
}
