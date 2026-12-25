import { splitLetters, splitWord } from "../teamName";
import { isolate, splitTeams } from "../stories/you";

// Writing on a canvas. A canvas knows nothing about line breaks, long names or
// letters that a phone cannot draw, so all of that is here.

export interface Pen {
  ctx: CanvasRenderingContext2D;
  // The font of the website, then the phone's own fonts for emojis and Arabic.
  family: string;
  safe: (text: string) => string;
  // Widths we have measured already.
  widths: Map<string, number>;
}

export interface Style {
  size: number;
  weight: number;
  color: string;
  align?: "left" | "center" | "right";
  stretch?: Stretch;
}

// Narrow letters, for long names in a small space. Our font has real ones.
export type Stretch = "condensed" | "extra-condensed";

export interface Fitted {
  lines: { text: string; up: number; down: number }[];
  size: number;
  weight: number;
  height: number;
}

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
// Letters, numbers and signs that our own font surely has.
const PLAIN = /^[\u0020-\u007e\u00a0-\u00ff]*$/;

export function setFont({ ctx, family }: Pen, text: string, size: number, weight: number, stretch?: Stretch) {
  ctx.font = `${stretch ? `${stretch} ` : ""}${weight} ${size}px ${family}`;
  // Big letters stand a little closer, like the headlines on the website.
  // Arabic letters are joined, so they keep their own distance.
  if ("letterSpacing" in ctx) {
    ctx.letterSpacing = PLAIN.test(text) && weight >= 800 && !stretch ? `${(-size * 0.02).toFixed(2)}px` : "0px";
  }
  ctx.direction = RTL.test(text) ? "rtl" : "ltr";
}

// We measure each text once, at 100px, because measuring is the slow part. Half
// the size is half the width.
export function widthOf(pen: Pen, text: string, size: number, weight: number, stretch?: Stretch): number {
  const key = `${stretch ?? ""} ${weight} ${text}`;
  let width = pen.widths.get(key);

  if (width === undefined) {
    setFont(pen, text, 100, weight, stretch);
    const box = pen.ctx.measureText(text);
    // Some letters lean out of their own box.
    width = Math.max(box.width, box.actualBoundingBoxRight);
    pen.widths.set(key, width);
  }

  return (width * size) / 100;
}

export function put(pen: Pen, text: string, x: number, y: number, { size, weight, color, align = "left", stretch }: Style) {
  setFont(pen, text, size, weight, stretch);
  pen.ctx.fillStyle = color;
  pen.ctx.textAlign = align;
  pen.ctx.textBaseline = "alphabetic";
  pen.ctx.fillText(text, x, y);
}

export interface Room {
  size: number;
  // The smallest size before we break a long word.
  min: number;
  weight: number;
  width: number;
  lines: number;
}

// Where a word that is too long may break: nowhere, only after a "_" or a "-",
// or between any two letters.
type Breaks = "none" | "parts" | "letters";
// "ingrams_bro1_fc" gets this much smaller before "ingrams" breaks.
const SMALLER = 0.7;

// Finds the biggest size at which the whole text fits. First it makes the text
// smaller, then it breaks long words in a good place, then anywhere, and then it
// makes it smaller again. It never cuts anything off.
export function fit(pen: Pen, raw: string, { size, min, weight, width, lines }: Room): Fitted {
  const text = pen.safe(raw);
  const step = Math.max(1, Math.round(size / 40));

  for (let now = size; now >= min; now -= step) {
    const found = wrap(pen, text, now, weight, width, "none");
    if (found && found.length <= lines) return measure(pen, found, now, weight);
  }

  // Joined Arabic letters must stay together, so that only gets smaller.
  const canBreak = !RTL.test(text);
  for (let now = size; canBreak && now >= Math.max(28, min * SMALLER); now -= step) {
    const found = wrap(pen, text, now, weight, width, "parts");
    if (found && found.length <= lines) return measure(pen, found, now, weight);
  }

  for (let now = canBreak ? size : min; now > 8; now -= step) {
    const found = wrap(pen, text, now, weight, width, canBreak ? "letters" : "none");
    if (found && found.length <= lines) return measure(pen, found, now, weight);
  }

  return measure(pen, [text], 8, weight);
}

function wrap(pen: Pen, text: string, size: number, weight: number, width: number, breaks: Breaks): string[] | null {
  const fits = (part: string) => widthOf(pen, part, size, weight) <= width;
  const lines: string[] = [];
  let line = "";

  // "Team M": a short last word stays with the word before it.
  const words = text.split(" ");
  if (words.length > 1 && splitLetters(words[words.length - 1]).length < 3) words.push(words.splice(-2).join(" "));

  for (const word of words) {
    const longer = line ? `${line} ${word}` : word;

    if (fits(longer)) {
      line = longer;
      continue;
    }

    if (line) lines.push(line);
    line = word;
    if (fits(word)) continue;
    if (breaks === "none") return null;

    // One word that is wider than the picture.
    const pieces = breakWord(word, fits, breaks);
    if (!pieces) return null;
    lines.push(...pieces.slice(0, -1));
    line = pieces[pieces.length - 1];
  }

  return [...lines, line];
}

// "ingrams_bro1_fc" is "ingrams_" and "bro1_fc". A word without a good place to
// break is cut between two letters, but never with 1 or 2 letters alone.
function breakWord(word: string, fits: (part: string) => boolean, breaks: Breaks): string[] | null {
  const lines: string[] = [];
  let line = "";

  for (const part of splitWord(word)) {
    if (fits(line + part)) {
      line += part;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    if (breaks === "parts" && !fits(part)) return null;
    for (const letter of splitLetters(part)) {
      if (line && !fits(line + letter)) {
        lines.push(line);
        line = "";
      }
      line += letter;
    }
    if (!fits(line)) return null;

    // The last line takes letters from the line before it.
    const [before, last] = [splitLetters(lines[lines.length - 1] ?? ""), splitLetters(line)];
    const missing = 3 - last.length;
    if (missing > 0 && last.length < splitLetters(part).length && before.length > missing + 3) {
      lines[lines.length - 1] = before.slice(0, -missing).join("");
      line = before.slice(-missing).join("") + line;
      if (!fits(line)) return null;
    }
  }
  return [...lines, line];
}

// Tall letters, such as Arabic ones and capitals with accents, get more room.
function measure(pen: Pen, texts: string[], size: number, weight: number): Fitted {
  const lines = texts.map((text) => {
    setFont(pen, text, size, weight);
    const box = pen.ctx.measureText(text);
    return {
      text,
      up: Math.max(size * 0.76, box.actualBoundingBoxAscent),
      down: Math.max(size * 0.22, box.actualBoundingBoxDescent),
    };
  });

  return { lines, size, weight, height: lines.reduce((sum, line) => sum + line.up + line.down, 0) };
}

// Draws a fitted text with its top at y, and gives back where it ends.
export function putFitted(pen: Pen, fitted: Fitted, x: number, y: number, color: string, align: Style["align"] = "left"): number {
  let top = y;

  for (const line of fitted.lines) {
    put(pen, line.text, x, top + line.up, { size: fitted.size, weight: fitted.weight, color, align });
    top += line.up + line.down;
  }

  return top;
}

// A sentence that starts on the left, also when an Arabic name is in it.
export interface Sentence {
  fitted: Fitted;
  // One for each letter of the whole text: the team name it is part of.
  teams: (string | null)[];
  text: string;
}

export function fitSentence(pen: Pen, raw: string, room: Room): Sentence {
  const teams: (string | null)[] = [];
  let text = "";

  for (const part of splitTeams(raw)) {
    // The spaces around a name must stay, and "safe" takes them away.
    const [, before, middle, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(part.text)!;
    const clean = `${before}${middle && pen.safe(part.isTeam ? isolate(middle) : middle)}${after}`;
    text += clean;
    for (let i = 0; i < clean.length; i++) teams.push(part.isTeam ? part.text : null);
  }

  return { fitted: fit(pen, text, room), teams, text };
}

// teamColor: the colour of each team name.
export function putSentence(
  pen: Pen, { fitted, teams, text }: Sentence, x: number, y: number, color: string, teamColor: (team: string) => string,
): number {
  const { ctx } = pen;
  let top = y;
  let from = 0;

  for (const line of fitted.lines) {
    const start = Math.max(0, text.indexOf(line.text, from));
    from = start + line.text.length;
    const base = top + line.up;

    setFont(pen, line.text, fitted.size, fitted.weight);
    ctx.direction = "ltr";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    if (RTL.test(line.text)) {
      // The letters are not in the order of the screen, so it stays one colour.
      ctx.fillStyle = color;
      ctx.fillText(line.text, x, base);
    } else {
      let left = x;
      for (let i = 0; i < line.text.length; ) {
        let end = i + 1;
        while (end < line.text.length && teams[start + end] === teams[start + i]) end++;
        const piece = line.text.slice(i, end);
        const team = teams[start + i];
        ctx.fillStyle = team === null ? color : teamColor(team);
        ctx.fillText(piece, left, base);
        left += ctx.measureText(piece).width;
        i = end;
      }
    }

    top += line.up + line.down;
  }

  return top;
}

// Phones draw an empty box for a letter that none of their fonts has. We draw
// each unusual letter once, very small, and compare it with such a box. If it
// is one, a plain letter takes its place: 𝐵 becomes B.
export function makeSafe(family: string): (text: string) => string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const known = new Map<string, boolean>();

  const picture = (letter: string) => {
    ctx.clearRect(0, 0, 48, 48);
    ctx.font = `400 28px ${family}`;
    ctx.fillText(letter, 6, 34);
    return ctx.getImageData(0, 0, 48, 48).data.join();
  };

  const empty = new Array(48 * 48 * 4).fill(0).join();
  // U+0378 is a number that no letter has.
  const box = picture("\u0378");

  const canDraw = (letter: string) => {
    if (PLAIN.test(letter) || /^[\s\u200B-\u200F\u2066-\u2069\uFE0F]*$/.test(letter)) return true;
    if (!known.has(letter)) {
      const drawn = picture(letter);
      known.set(letter, drawn !== box && drawn !== empty);
    }
    return known.get(letter)!;
  };

  return (text) => {
    if (PLAIN.test(text)) return text;

    const result = splitLetters(text)
      .map((letter) => {
        if (canDraw(letter)) return letter;
        const simple = letter.normalize("NFKD").replace(/\p{M}/gu, "");
        return canDraw(simple) ? simple : "";
      })
      .join("")
      .replace(/\s+/g, " ")
      .trim();

    // Better a strange name than no name.
    return result || text;
  };
}
