import Link from "next/link";
import { flyerAddress } from "@/lib/flyers/address";
import { canBeFlyer } from "@/lib/flyers/stories";
import { plain } from "@/lib/stories/you";
import styles from "./flyerLink.module.css";

interface FlyerLinkProps {
  story: { id: string; type: string; headline: string };
  // The gameweek of the page. null: this page has no flyers.
  gameweek?: number | "newest" | null;
}

// The small icon in the corner of a story card. The card must be
// "position: relative", and keep its first line clear of the icon.
export default function FlyerLink({ story, gameweek = "newest" }: FlyerLinkProps) {
  if (gameweek === null || !canBeFlyer(story)) return null;

  return (
    <Link
      href={flyerAddress({ story: story.id, gameweek: gameweek === "newest" ? null : gameweek })}
      prefetch={false}
      className={styles.link}
      aria-label={`Create a flyer: ${plain(story.headline)}`}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 15V4m0 0L8 8m4-4 4 4M7 11.500H5.500V20h13v-8.500H17" />
      </svg>
    </Link>
  );
}
