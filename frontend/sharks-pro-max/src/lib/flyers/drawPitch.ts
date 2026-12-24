import { WATER } from "../shapes";
import { WORDS, drawGlow, drawPlayer } from "./drawPlayer";
import { TEAM_LILAC, TONES, planWords, putWords, shrink } from "./drawStory";
import type { PitchFlyer } from "./pitch";
import {
  BOTTOM, EDGE, PINK, PURPLE, SITE, SIZES, SOFT, TOP, W, WHITE, WIDE, box, drawHead, fin, sea, type Shape,
} from "./pieces";
import { put, widthOf, type Pen } from "./text";

// A flyer with a whole team. The words on top take what they need, and the pitch
// gets everything else.

const PILL = 58;
const GAP = 12;
// Five players in one line, with a little water between them.
const CARD = 206;
const BENCH_CARD = 198;

export function drawPitch(pen: Pen, flyer: PitchFlyer, size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];
  const isTall = size === "tall";
  const [color, light, deep] = TONES[flyer.tone];
  const bright: [string, string] = [color, light];

  const start = top + (isTall ? 96 : 78);
  const end = isTall ? footY - 58 : footY - 40;
  const rows = flyer.lines.length + (flyer.bench ? 1 : 0);
  const pills = planPills(pen, flyer);
  const extras = 20 + pills.height + 8 + 30;

  // First with big shirts. When the words need more, the shirts get smaller.
  // The headline always stays, and the second sentence only when it fits.
  const [large, small] = flyer.bench ? (isTall ? [178, 164] : [166, 156]) : isTall ? [212, 186] : [190, 172];
  const without = { ...flyer, detail: "" };
  const tries = [[flyer, large], [flyer, small], [without, small]] as const;
  const big = isTall ? 104 : 84;
  const plans = tries.map(([texts, row]) => {
    const room = end - start - extras - rows * row;
    const plan = (lines: number, scale: number) => planWords(pen, texts, scale, big, isTall ? 42 : 38, lines);
    // "The Blacklist, 62 points" looks best on one line.
    const one = flyer.points === null ? plan(1, 1) : null;
    const words = one && one.headline.fitted.size >= 54 ? one : shrink((scale) => plan(3, scale), ({ height: high }) => high <= room);
    return { words, isOk: words.height <= room && words.headline.fitted.size >= 46 };
  });
  const { words } = plans.find(({ isOk }) => isOk) ?? plans[2];

  // A line of players is not higher than it looks good, also on a tall picture.
  const free = end - start - extras - words.height;
  const rowHeight = Math.min(free / rows, 236);
  const spare = Math.max(0, free - rowHeight * rows);

  drawHead(pen, top, flyer.label);
  let y = start + spare * 0.45;
  y = putWords(pen, words, y, { words: WHITE, team: (name) => (flyer.heroes.includes(name) ? color : TEAM_LILAC), detail: SOFT });
  y = putPills(pen, pills, y + 20);

  const pitchTop = y + 8;
  drawWater(pen, pitchTop, end + 30);

  const shirt = Math.min(134, ((rowHeight - WORDS - 14) * 64) / 60);
  const rowTop = (index: number) => pitchTop + 30 + index * rowHeight;
  const placed = flyer.lines.flatMap((line, row) =>
    line.map((player, index) => ({
      player,
      place: {
        x: W / 2 + (index - (line.length - 1) / 2) * (CARD + 8), y: rowTop(row), width: CARD, shirt, bright, hasStars: flyer.hasStars,
      },
    })));
  if (flyer.bench) placed.push(...placeBench(pen, flyer, rowTop(flyer.lines.length) - 10, rowHeight, shirt, bright));

  for (const { player, place } of placed) {
    if (player.isStar) drawGlow(pen, place.x, place.y + shirt / 2, shirt, light);
  }
  for (const { player, place } of placed) drawPlayer(pen, player, place);

  // The sea at the bottom, in the colour of the story.
  sea(pen, end + 2, height, 40, color);
  if (isTall) {
    fin(pen, W - 430, height, 300, light);
    sea(pen, height - 130, height, 60, deep);
  }
  put(pen, SITE, W - EDGE, isTall ? footY + 14 : footY + 16, { size: 36, weight: 800, color: PURPLE, align: "right" });
}

function drawWater(pen: Pen, top: number, end: number) {
  const { ctx } = pen;
  sea(pen, top - 6, end, 40, "#3a1690");

  const from = top + 26;
  const place = new DOMMatrix([W / 100, 0, 0, (end - from) / 120, 0, from]);
  const make = (path: string) => {
    const placed = new Path2D();
    placed.addPath(new Path2D(path), place);
    return placed;
  };

  ctx.fillStyle = "#4a1fa8";
  WATER.waves.forEach((path) => ctx.fill(make(path)));
  ctx.strokeStyle = "#8a6bd6";
  ctx.lineWidth = 4;
  WATER.lines.forEach((path) => ctx.stroke(make(path)));
}

// The four on the bench, with the word next to them, so it costs no extra line.
function placeBench(pen: Pen, flyer: PitchFlyer, y: number, height: number, shirt: number, bright: [string, string]) {
  const players = flyer.bench!;
  const from = W - 14 - players.length * (BENCH_CARD + 6);
  pen.ctx.fillStyle = "#c6b0f4";
  pen.ctx.fillRect(0, y - 6, W, height + 60);

  const middle = y + height / 2 - 8;
  put(pen, "Bench", 36, middle + (flyer.benchNote ? -6 : 14), { size: 46, weight: 900, color: PURPLE });
  if (flyer.benchNote) {
    const width = widthOf(pen, flyer.benchNote, 32, 800, "condensed");
    box(pen, 36, middle + 14, width + 24, 48, [4, 14, 4, 4], PINK);
    put(pen, flyer.benchNote, 48, middle + 49, { size: 32, weight: 800, color: PURPLE, stretch: "condensed" });
  }

  return players.map((player, index) => ({
    player,
    place: { x: from + (index + 0.5) * (BENCH_CARD + 6), y: y + 12, width: BENCH_CARD, shirt, bright, hasStars: flyer.hasStars },
  }));
}

// ---------------------------------- The short facts between words and pitch

interface Pill {
  text: string;
  back: string | null;
  color: string;
  weight: number;
  size: number;
  width: number;
}

interface Pills {
  rows: Pill[][];
  height: number;
}

function planPills(pen: Pen, flyer: PitchFlyer): Pills {
  const [color] = TONES[flyer.tone];
  const all: [string | null, string | null, string, number][] = [
    [flyer.warning, WHITE, PURPLE, 900],
    [flyer.points, color, PURPLE, 900],
    [pen.safe(flyer.who), null, SOFT, 700],
    [flyer.place, null, WHITE, 800],
    [flyer.chip, PINK, PURPLE, 800],
    [flyer.cost, null, SOFT, 700],
  ];

  const rows: Pill[][] = [];
  let used = Infinity;
  for (const [text, back, ink, weight] of all) {
    if (!text) continue;
    // A very long name gets smaller until it fits on its own line.
    let size = 38;
    while (size > 20 && widthOf(pen, text, size, weight) > WIDE - 40) size -= 1;
    const width = widthOf(pen, text, size, weight) + (back ? 40 : 12);
    if (used + width > WIDE) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push({ text, back, color: ink, weight, size, width });
    used += width + GAP;
  }

  return { rows, height: rows.length * PILL + Math.max(0, rows.length - 1) * GAP };
}

function putPills(pen: Pen, { rows }: Pills, top: number): number {
  let y = top;
  for (const row of rows) {
    let x = EDGE;
    for (const { text, back, color, weight, size, width } of row) {
      if (back) box(pen, x, y, width, PILL, [6, 20, 6, 6], back);
      put(pen, text, x + (back ? 20 : 0), y + 43, { size, weight, color });
      x += width + GAP;
    }
    y += PILL + GAP;
  }
  return rows.length > 0 ? y - GAP : top;
}
