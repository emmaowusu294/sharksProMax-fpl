import FlyerLink from "@/components/flyers/FlyerLink";
import type { Story } from "@/lib/stories/pick";
import type { StoryWeek } from "@/lib/stories/week";
import type { LeaderboardEntry } from "@/lib/types";
import { Figure } from "./MainStory";
import StoryText from "./StoryText";
import styles from "./stories.module.css";

interface ShortStoriesProps {
  stories: Story[];
  week: StoryWeek;
  // For the links to a flyer.
  flyers?: number | "newest" | null;
  onShow: (entry: LeaderboardEntry) => void;
}

export default function ShortStories({ stories, week, flyers, onShow }: ShortStoriesProps) {
  if (stories.length === 0) return null;

  return (
    <div className={styles.shorts}>
      {stories.map((story) => {
        const entry = week.entries.find(
          (item) => item.entryId === story.stars[0] && item.sharksPoints !== null,
        );
        const body = (
          <>
            {story.figure && <Figure text={story.figure} unit={story.unit} />}
            <span className={styles.words}>
              <b>
                <StoryText text={story.headline} />
              </b>
              <StoryText text={story.detail} part="detail" />
            </span>
          </>
        );

        // A story about a team opens the score of that team.
        return (
          <div key={story.type} className={styles.withFlyer}>
            {entry ? (
              <button type="button" className={styles.row} onClick={() => onShow(entry)}>
                {body}
              </button>
            ) : (
              <div className={styles.row}>{body}</div>
            )}
            <FlyerLink story={story} gameweek={flyers} />
          </div>
        );
      })}
    </div>
  );
}
