import { canBeFlyer } from "@/lib/flyers/allowed";
import { plain } from "@/lib/stories/you";
import FlyerIcon from "./FlyerIcon";

interface FlyerLinkProps {
  story: { id: string; type: string; headline: string };
  // The gameweek of the page. null: this page has no flyers.
  gameweek?: number | "newest" | null;
}

// The small icon in the corner of a story card. The card must keep its first
// line clear of the icon.
export default function FlyerLink({ story, gameweek = "newest" }: FlyerLinkProps) {
  if (gameweek === null || !canBeFlyer(story)) return null;

  return (
    <FlyerIcon
      wish={{ story: story.id, gameweek: gameweek === "newest" ? null : gameweek }}
      label={`Create a flyer: ${plain(story.headline)}`}
    />
  );
}
