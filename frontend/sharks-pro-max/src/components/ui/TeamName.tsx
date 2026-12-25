import { Fragment } from "react";
import { splitName, type NamePiece } from "@/lib/teamName";

interface TeamNameProps {
  name: string;
}

// A team name that breaks in a good place. A word goes to the next line as a
// whole. Only a word that is too long for a line breaks inside: "ingrams_" and
// "bro1_fc", and never with one letter alone. <bdi> keeps an Arabic name from
// turning around the words next to it.
export default function TeamName({ name }: TeamNameProps) {
  return (
    <bdi>
      {splitName(name).map((pieces, index) => (
        <Fragment key={index}>
          {index > 0 && " "}
          {pieces.length > 1 ? <span className="inline-block max-w-full">{pieces.map(showPiece)}</span> : pieces.map(showPiece)}
        </Fragment>
      ))}
    </bdi>
  );
}

const showPiece = ({ text, isTogether }: NamePiece, index: number) => (
  <Fragment key={index}>
    {index > 0 && <wbr />}
    {isTogether ? <span className="whitespace-nowrap">{text}</span> : text}
  </Fragment>
);
