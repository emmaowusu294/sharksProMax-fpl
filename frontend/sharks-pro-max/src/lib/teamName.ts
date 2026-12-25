// Where a long team name may go to a new line.

// The longest part that always stays on one line. It fits in every box we have.
const TOGETHER = 8;
const LETTERS = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
const JOINED = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

// What a reader sees as one letter. An emoji can be 7 characters long.
export const splitLetters = (text: string): string[] =>
  LETTERS ? Array.from(LETTERS.segment(text), (part) => part.segment) : Array.from(text);

// "ingrams_bro1_fc" is "ingrams_", "bro1_fc". No part is shorter than 3 letters,
// so nothing stands alone on a line.
export function splitWord(word: string): string[] {
  const parts: string[] = [];
  for (const part of word.match(/[^_\-./&+]*[_\-./&+]+|[^_\-./&+]+/g) ?? []) {
    const last = parts[parts.length - 1];
    if (last !== undefined && (splitLetters(last).length < 3 || splitLetters(part).length < 3)) parts[parts.length - 1] += part;
    else parts.push(part);
  }
  return parts;
}

export interface NamePiece {
  text: string;
  isTogether: boolean;
}

// The words of a name for the page, and the pieces of every word. Between two
// pieces a new line is fine, but only when the whole word does not fit. A very
// long piece may break inside, but its last 4 letters stay together.
export function splitName(name: string): NamePiece[][] {
  // "Team M": a short last word stays with the word before it.
  const joined = name.trim().replace(/ +(?=\S{1,2}$)/u, "\u00a0");

  return joined.split(/ +/).map((word) => splitWord(word).flatMap((text) => {
    const letters = splitLetters(text);
    // Arabic letters are joined, so they look different when we cut them.
    if (JOINED.test(text)) return [{ text, isTogether: false }];
    if (letters.length <= TOGETHER) return [{ text, isTogether: letters.length > 1 }];
    return [
      { text: letters.slice(0, -4).join(""), isTogether: false },
      { text: letters.slice(-4).join(""), isTogether: true },
    ];
  }));
}
