import TeamName from "@/components/ui/TeamName";
import FlyerLink from "@/components/flyers/FlyerLink";
import StoryText from "@/components/stories/StoryText";
import type { LiveStory } from "@/lib/live/pick";
import type { StoryWeek } from "@/lib/stories/week";
import type { LeaderboardEntry } from "@/lib/types";
import styles from "./live.module.css";

interface LiveStoriesProps {
  stories: LiveStory[];
  // To find the score that opens with a tap.
  week: Pick<StoryWeek, "entries">;
  // Stories this phone has not shown before.
  unseen: string[];
  // Two next to each other on a big screen.
  wide?: boolean;
  onShow: (entry: LeaderboardEntry) => void;
}

// A mix of big numbers, players, head-to-heads and short lines.
export default function LiveStories({ stories, week, unseen, wide = false, onShow }: LiveStoriesProps) {
  if (stories.length === 0) return null;

  return (
    <div className={wide ? `${styles.feed} ${styles.wide}` : styles.feed}>
      {stories.map((story) => {
        const entry = week.entries.find(
          (item) => item.entryId === story.star && item.sharksPoints !== null,
        );
        const shared = {
          className: styles.card,
          "data-look": story.look,
          "data-mine": story.mine || undefined,
        };
        const body = <Body story={story} isNew={unseen.includes(story.id)} />;

        // A story about a team opens the score of that team.
        return (
          <div key={story.id} data-keep={story.id} className={styles.item}>
            {entry ? (
              <button type="button" onClick={() => onShow(entry)} {...shared}>
                {body}
              </button>
            ) : (
              <div {...shared}>{body}</div>
            )}
            <FlyerLink story={story} />
          </div>
        );
      })}
    </div>
  );
}

function Body({ story, isNew }: { story: LiveStory; isNew: boolean }) {
  return (
    <>
      {(isNew || story.label) && (
        <span className={styles.label}>
          {isNew && <span className={styles.fresh}>New</span>}
          {story.label}
        </span>
      )}

      {story.sides && (
        <span className={styles.sides}>
          {story.sides.map((side, index) => (
            // Two teams can have the same name.
            <span key={index} data-me={side.isMe || undefined}>
              <b>
                {side.value} <small>{side.unit}</small>
              </b>
              <span>
                <TeamName name={side.name} />
                {side.person && <small>{side.person}</small>}
              </span>
            </span>
          ))}
        </span>
      )}

      {story.figure && (story.look === "number" || story.look === "player") && (
        <span className={styles.figure} data-long={story.figure.length > 6 || undefined}>
          {story.figure} <small>{story.unit}</small>
        </span>
      )}

      <span className={styles.words}>
        <b>
          <StoryText text={story.headline} />
        </b>
        <StoryText text={story.detail} part="detail" />
      </span>
    </>
  );
}
