import TeamName from "@/components/ui/TeamName";
import { splitTeams } from "@/lib/stories/you";

interface StoryTextProps {
  text: string;
  // The headline shows a team name in another shade. The detail makes it bold.
  part?: "headline" | "detail";
}

// The words of a story, with the team names standing out.
export default function StoryText({ text, part = "headline" }: StoryTextProps) {
  return (
    <>
      {splitTeams(text).map((piece, index) =>
        piece.isTeam ? (
          <span key={index} className={part === "headline" ? "team-shade" : "font-extrabold"}>
            <TeamName name={piece.text} />
          </span>
        ) : (
          piece.text
        ),
      )}
    </>
  );
}
