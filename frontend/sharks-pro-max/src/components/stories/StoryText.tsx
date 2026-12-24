import { splitTeams } from "@/lib/stories/you";

interface StoryTextProps {
  text: string;
  // The headline shows a team name in another shade. The detail makes it bold.
  part?: "headline" | "detail";
}

// The words of a story, with the team names standing out. <bdi> keeps an
// Arabic name from turning around the words next to it.
export default function StoryText({ text, part = "headline" }: StoryTextProps) {
  return (
    <>
      {splitTeams(text).map((piece, index) =>
        piece.isTeam ? (
          <bdi key={index} className={part === "headline" ? "team-shade" : "font-extrabold"}>
            {piece.text}
          </bdi>
        ) : (
          piece.text
        ),
      )}
    </>
  );
}
