import { FIN, WAVE } from "../shapes";
import type { DeadlineFlyer, Flyer, ResultFlyer, Team, WeekFlyer } from "./facts";
import { fit, makeSafe, put, putFitted, widthOf, type Fitted, type Pen } from "./text";

// Paints a flyer. All words and numbers come from facts.ts. Everything here is
// about size, colour and place.

export type Shape = "normal" | "tall";

export const SIZES: Record<Shape, { width: number; height: number }> = {
  // For the group.
  normal: { width: 1080, height: 1350 },
  // For WhatsApp Status.
  tall: { width: 1080, height: 1920 },
};

const W = 1080;
const EDGE = 72;
const WIDE = W - 2 * EDGE;

// WhatsApp puts its own things over the top and the bottom of a Status, so the
// words stay away from there.
const TOP: Record<Shape, number> = { normal: 64, tall: 260 };
const BOTTOM: Record<Shape, number> = { normal: 64, tall: 330 };

const SITE = "sharkspromax.vercel.app";

// The colours of the website. Green = the winner, cyan = you.
const PURPLE = "#2a0c66";
const VIOLET = "#7f4bf0";
const FIN_BACK = "#4a1fa8";
const FIN_FRONT = "#6a35dc";
const SOFT = "#d5c8f5";
const GREEN = "#7cf043";
const GREEN_LIGHT = "#b0ff74";
const GREEN_DEEP = "#4fd62a";
const CYAN = "#35e3f7";
const CYAN_LIGHT = "#8ff1fc";
const WHITE = "#fff";

// WhatsApp and slow phones like small pictures.
const MOST_BYTES = 1_000_000;

export async function drawFlyer(flyer: Flyer, shape: Shape): Promise<Blob> {
  const { width, height } = SIZES[shape];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This phone cannot make pictures.");

  const family = getComputedStyle(document.body).fontFamily;
  await loadFonts(family, flyer);
  const pen: Pen = { ctx, family, safe: makeSafe(family), widths: new Map() };

  ctx.fillStyle = PURPLE;
  ctx.fillRect(0, 0, W, height);

  if (flyer.kind === "result") drawResult(pen, flyer, shape);
  else if (flyer.kind === "deadline") drawDeadline(pen, flyer, shape);
  else drawWeek(pen, flyer, shape);

  return toBlob(canvas);
}

// A canvas does not wait for a font. Without this, the first flyer could come
// out in a plain one. The text matters: "ł" sits in another file than "l".
async function loadFonts(family: string, flyer: Flyer) {
  const text = `0123456789${JSON.stringify(flyer)}`;
  await Promise.all(
    [500, 700, 800, 900].map((weight) => document.fonts.load(`${weight} 40px ${family}`, text).catch(() => [])),
  );
}

// A PNG keeps the letters perfectly sharp, and ours are about 0.2 MB. If one is
// ever too big, a very good JPEG takes its place.
async function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  const save = (type: string) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("We couldn't make the picture."))), type, 0.92),
    );
  const png = await save("image/png");

  return png.size < MOST_BYTES ? png : save("image/jpeg");
}

// ------------------------------------------------------------- Small pieces

function shape(pen: Pen, path: string, x: number, y: number, scaleX: number, scaleY: number, color: string) {
  pen.ctx.save();
  pen.ctx.translate(x, y);
  pen.ctx.scale(scaleX, scaleY);
  pen.ctx.fillStyle = color;
  pen.ctx.fill(new Path2D(path));
  pen.ctx.restore();
}

// "bottom" is where the fin leaves the water.
const fin = (pen: Pen, x: number, bottom: number, size: number, color: string) =>
  shape(pen, FIN, x, bottom - size, size / 400, size / 400, color);

// A wave with everything below it, down to "end".
function sea(pen: Pen, top: number, end: number, height: number, color: string) {
  shape(pen, WAVE, 0, top, W / 520, height / 60, color);
  pen.ctx.fillStyle = color;
  pen.ctx.fillRect(0, top + height - 1, W, end - top - height + 1);
}

function box(pen: Pen, x: number, y: number, width: number, height: number, corners: number[], color: string) {
  const { ctx } = pen;
  const [a, b, c, d] = corners;
  ctx.beginPath();
  ctx.moveTo(x + a, y);
  ctx.arcTo(x + width, y, x + width, y + height, b);
  ctx.arcTo(x + width, y + height, x, y + height, c);
  ctx.arcTo(x, y + height, x, y, d);
  ctx.arcTo(x, y, x + width, y, a);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawHead(pen: Pen, y: number, label: string) {
  put(pen, "Sharks Pro Max", EDGE, y + 36, { size: 44, weight: 900, color: WHITE });
  put(pen, label, W - EDGE, y + 36, { size: 40, weight: 700, color: WHITE, align: "right" });
}

const heightOf = (parts: Fitted[], gap: number) =>
  parts.reduce((sum, part) => sum + part.height, 0) + gap * (parts.length - 1);

// ------------------------------------------- The winner, and the month

function drawResult(pen: Pen, flyer: ResultFlyer, size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];
  const greenTop = top + (size === "tall" ? 220 : 116);
  const waveHeight = 84;

  // Everything between the green wave and the line at the bottom. The rows are
  // as high as there is room for, and the green panel takes what is left.
  const count = flyer.rows.length;
  // Without rows the wave needs some room above the line at the bottom.
  const room = footY - (count > 0 ? 70 : 150) - greenTop - waveHeight;
  // Five or more rows only happen with a tie, and then they stand closer.
  const least = count > 4 ? 84 : 100;
  const plan = planPanel(pen, flyer, (panel) => (count > 0 ? (room - panel - 70) / count >= least : panel <= room));
  const free = room - plan.height - (count > 0 ? 70 : 0);
  const rowHeight = count > 0 ? Math.min(size === "tall" ? 136 : 124, free / count) : 0;
  const spare = Math.max(0, free - rowHeight * count);
  const greenEnd = greenTop + waveHeight + plan.height + spare;

  // Two great fins cut through the wave behind the green panel.
  fin(pen, 560, greenTop + 70, size === "tall" ? 250 : 154, FIN_BACK);
  fin(pen, 800, greenTop + 74, size === "tall" ? 180 : 112, FIN_FRONT);
  sea(pen, greenTop - 34, greenTop + 100, 90, VIOLET);
  sea(pen, greenTop, greenEnd + 80, waveHeight, GREEN);

  // One fin for one winner, and two of the same size when it is shared.
  const finSize = Math.min(420, plan.height * 0.72);
  if (flyer.winners.length === 1) {
    fin(pen, W - finSize * 0.86, greenEnd + 60, finSize, GREEN_LIGHT);
  } else {
    fin(pen, W - finSize * 1.3, greenEnd + 60, finSize * 0.8, GREEN_LIGHT);
    fin(pen, W - finSize * 0.72, greenEnd + 60, finSize * 0.8, GREEN_LIGHT);
  }
  sea(pen, greenEnd - 6, greenEnd + 70, 60, GREEN_DEEP);
  sea(pen, greenEnd + 12, height, 62, PURPLE);

  drawHead(pen, top, flyer.label);
  plan.draw(greenTop + waveHeight + spare / 2);

  flyer.rows.forEach((row, index) => {
    const y = greenEnd + 70 + index * rowHeight;
    if (index > 0) {
      pen.ctx.fillStyle = "rgb(213 200 245 / 22%)";
      pen.ctx.fillRect(EDGE, y, WIDE, 2);
    }
    drawRow(pen, row, y, rowHeight);
  });

  drawFoot(pen, flyer.foot, footY, WHITE);
}

function drawFoot(pen: Pen, text: string, y: number, color: string) {
  put(pen, SITE, W - EDGE, y, { size: 36, weight: 800, color, align: "right" });
  putBase(pen, text, EDGE, y, 34, WIDE - widthOf(pen, SITE, 36, 800) - 30, color);
}

// One line that gets smaller when it is too long.
function putBase(pen: Pen, text: string, x: number, y: number, size: number, width: number, color: string, weight = 600) {
  let now = size;
  while (now > 20 && widthOf(pen, text, now, weight) > width) now -= 1;
  put(pen, text, x, y, { size: now, weight, color });
}

function drawRow(pen: Pen, row: ResultFlyer["rows"][number], y: number, height: number) {
  const middle = y + height / 2;
  const points = { size: 56, weight: 900, color: WHITE, align: "right" as const };
  const left = EDGE + 118;
  const width = WIDE - 118 - widthOf(pen, row.points, 56, 900) - 36;

  const isLow = height < 96;
  const team = fit(pen, row.team, { size: isLow ? 40 : 46, min: 30, weight: 800, width, lines: 1 });
  const person = fit(pen, row.person, { size: isLow ? 30 : 32, min: 24, weight: 500, width, lines: 1 });
  const gap = isLow ? 0 : 6;
  const start = middle - heightOf([team, person], gap) / 2;

  put(pen, row.place, EDGE, middle + 16, { size: 44, weight: 900, color: SOFT });
  putFitted(pen, person, left, putFitted(pen, team, left, start, WHITE) + gap, SOFT);
  put(pen, row.points, W - EDGE, middle + 20, points);
}

interface Plan {
  height: number;
  draw: (top: number) => void;
}

// Tries the names big first, then smaller, until the whole flyer fits.
function planPanel(pen: Pen, flyer: ResultFlyer, isOk: (height: number) => boolean): Plan {
  const make = flyer.winners.length === 1 ? planOne : flyer.winners.length <= 3 ? planSideBySide : planList;
  let plan = make(pen, flyer, 1);
  for (let scale = 0.95; scale > 0.45 && !isOk(plan.height); scale -= 0.05) plan = make(pen, flyer, scale);
  return plan;
}

const scoreHeight = (scale: number) => Math.max(116, Math.round(180 * scale));

// The points in a purple box, and next to it how the win was.
function drawScore(pen: Pen, flyer: ResultFlyer, y: number, scale: number) {
  const height = scoreHeight(scale);
  const size = height * 0.8;
  const number = widthOf(pen, flyer.points, size, 900);
  const unit = widthOf(pen, flyer.unit, 38, 700);
  const width = number + unit + 84;

  box(pen, EDGE, y, width, height, [8, 44, 8, 8], PURPLE);
  put(pen, flyer.points, EDGE + 32, y + height * 0.79, { size, weight: 900, color: WHITE });
  put(pen, flyer.unit, EDGE + 32 + number + 18, y + height * 0.79, { size: 38, weight: 700, color: WHITE });

  const line = fit(pen, flyer.line, { size: 54, min: 38, weight: 800, width: WIDE - width - 40, lines: 2 });
  putFitted(pen, line, EDGE + width + 40, y + (height - line.height) / 2, PURPLE);
}

function planOne(pen: Pen, flyer: ResultFlyer, scale: number): Plan {
  const [winner] = flyer.winners;
  const title = fit(pen, flyer.title, { size: 48, min: 40, weight: 800, width: WIDE, lines: 1 });
  const team = fit(pen, winner.team, { size: 172 * scale, min: 104 * scale, weight: 900, width: WIDE, lines: 3 });
  const person = fit(pen, winner.person, { size: 46, min: 34, weight: 600, width: WIDE, lines: 2 });

  return {
    height: title.height + 14 + team.height + 8 + person.height + 34 + scoreHeight(scale) + 40,
    draw(top) {
      let y = putFitted(pen, title, EDGE, top, PURPLE) + 14;
      y = putFitted(pen, team, EDGE, y, PURPLE) + 8;
      y = putFitted(pen, person, EDGE, y, PURPLE) + 34;
      drawScore(pen, flyer, y, scale);
    },
  };
}

function planSideBySide(pen: Pen, flyer: ResultFlyer, scale: number): Plan {
  const gap = 56;
  const count = flyer.winners.length;
  const width = (WIDE - gap * (count - 1)) / count;
  const title = fit(pen, flyer.title, { size: 48, min: 40, weight: 800, width: WIDE, lines: 1 });
  const sides = flyer.winners.map((winner) => ({
    team: fit(pen, winner.team, { size: (count === 2 ? 92 : 68) * scale, min: (count === 2 ? 56 : 44) * scale, weight: 900, width, lines: 4 }),
    person: fit(pen, winner.person, { size: count === 2 ? 38 : 34, min: 28, weight: 600, width, lines: 3 }),
  }));
  const tallest = Math.max(...sides.map(({ team, person }) => heightOf([team, person], 8)));

  return {
    height: title.height + 30 + tallest + 40 + scoreHeight(scale) + 40,
    draw(top) {
      const y = putFitted(pen, title, EDGE, top, PURPLE) + 30;

      sides.forEach(({ team, person }, index) => {
        const x = EDGE + index * (width + gap);
        if (index > 0) {
          pen.ctx.fillStyle = "rgb(42 12 102 / 35%)";
          pen.ctx.fillRect(x - gap / 2 - 2, y, 4, tallest);
        }
        putFitted(pen, person, x, putFitted(pen, team, x, y, PURPLE) + 8, PURPLE);
      });

      drawScore(pen, flyer, y + tallest + 40, scale);
    },
  };
}

// Four or more teams: a list in two columns.
function planList(pen: Pen, flyer: ResultFlyer, scale: number): Plan {
  const gap = 48;
  const width = (WIDE - gap) / 2;
  const title = fit(pen, flyer.title, { size: 48, min: 40, weight: 800, width: WIDE, lines: 1 });
  const all: (Team & { isMore?: boolean })[] = [
    ...flyer.winners,
    ...(flyer.moreWinners ? [{ team: flyer.moreWinners, person: "", isMore: true }] : []),
  ];
  const cells = all.map(({ team, person }) => ({
    team: fit(pen, team, { size: 54 * scale, min: 36 * scale, weight: 900, width, lines: 2 }),
    person: person ? fit(pen, person, { size: 32, min: 26, weight: 600, width, lines: 2 }) : null,
  }));
  const cellHeight = Math.max(...cells.map(({ team, person }) => heightOf(person ? [team, person] : [team], 4))) + 24;

  return {
    height: title.height + 24 + Math.ceil(cells.length / 2) * cellHeight + 16 + scoreHeight(scale) + 40,
    draw(top) {
      const y = putFitted(pen, title, EDGE, top, PURPLE) + 24;

      cells.forEach(({ team, person }, index) => {
        const x = EDGE + (index % 2) * (width + gap);
        const end = putFitted(pen, team, x, y + Math.floor(index / 2) * cellHeight, PURPLE);
        if (person) putFitted(pen, person, x, end + 4, PURPLE);
      });

      drawScore(pen, flyer, y + Math.ceil(cells.length / 2) * cellHeight + 16, scale);
    },
  };
}

// ------------------------------------------------------------- The deadline

function drawDeadline(pen: Pen, flyer: DeadlineFlyer, size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];

  const ask = fit(pen, flyer.ask, { size: 150, min: 100, weight: 900, width: WIDE, lines: 1 });
  const inside = ask.height + 28 + (flyer.count ? 170 : 0) + 100;
  const waveTop = footY - inside - 90;

  // The question comes up out of the water, with two fins behind it.
  fin(pen, 330, waveTop + 76, size === "tall" ? 560 : 400, FIN_BACK);
  fin(pen, 720, waveTop + 80, size === "tall" ? 380 : 280, FIN_FRONT);
  sea(pen, waveTop - 44, waveTop + 120, 100, VIOLET);
  sea(pen, waveTop, height, 92, GREEN);

  drawHead(pen, top, "");

  const title = fit(pen, flyer.title, { size: 82, min: 56, weight: 800, width: WIDE, lines: 1 });
  // "Saturday," and "11:00." each get their own line when there is room.
  const cut = flyer.when.lastIndexOf(", ") + 1;
  const day = fit(pen, flyer.when.slice(0, cut), { size: 176, min: 96, weight: 900, width: WIDE, lines: 2 });
  const time = fit(pen, flyer.when.slice(cut + 1), { size: 176, min: 96, weight: 900, width: WIDE, lines: 1 });
  let y = top + (size === "tall" ? 150 : 116);
  y = putFitted(pen, title, EDGE, y, SOFT) + 22;
  y = putFitted(pen, day, EDGE, y, WHITE);
  putFitted(pen, time, EDGE, y, WHITE);

  y = putFitted(pen, ask, EDGE, waveTop + 92, PURPLE) + 28;

  if (flyer.count) {
    const { figure, text } = flyer.count;
    const number = widthOf(pen, figure, 104, 900);
    box(pen, EDGE, y, number + 64, 136, [8, 40, 8, 8], PURPLE);
    put(pen, figure, EDGE + 32, y + 106, { size: 104, weight: 900, color: WHITE });
    putBase(pen, text, EDGE + number + 96, y + 86, 58, WIDE - number - 100, PURPLE, 800);
  }

  put(pen, SITE, W - EDGE, footY, { size: 36, weight: 800, color: PURPLE, align: "right" });
}

// ------------------------------------------------------------------ My week

function drawWeek(pen: Pen, flyer: WeekFlyer, size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];
  const isTall = size === "tall";

  // One line when that is still big, otherwise two.
  const short = fit(pen, flyer.fact, { size: 60, min: 46, weight: 900, width: WIDE - 72, lines: 1 });
  const fact = short.size >= 46 ? short : fit(pen, flyer.fact, { size: 60, min: 46, weight: 900, width: WIDE - 72, lines: 2 });
  const factHeight = fact.height + 60;
  const statHeight = 176;
  const pointsSize = isTall ? 300 : 236;
  const inside = pointsSize * 0.76 + 36 + statHeight + 24 + factHeight + 96;
  const waveTop = footY - inside - 86;

  fin(pen, 500, waveTop + 72, isTall ? 380 : 230, FIN_BACK);
  fin(pen, 780, waveTop + 76, isTall ? 270 : 164, FIN_FRONT);
  sea(pen, waveTop - 40, waveTop + 120, 96, VIOLET);
  // Cyan always means you.
  sea(pen, waveTop, height, 88, CYAN);
  // The boxes stand in front of this one.
  fin(pen, W - EDGE - 210, waveTop + 88 + pointsSize * 0.76 + 50, isTall ? 250 : 200, CYAN_LIGHT);

  drawHead(pen, top, flyer.label);

  // The names get all the room between the top and the wave.
  let y = top + (isTall ? 120 : 90);
  if (flyer.warning) {
    const width = widthOf(pen, flyer.warning, 52, 900);
    box(pen, EDGE, y, width + 56, 84, [8, 28, 8, 8], WHITE);
    put(pen, flyer.warning, EDGE + 28, y + 60, { size: 52, weight: 900, color: PURPLE });
    y += 84 + 26;
  }

  const room = waveTop - 20 - y;
  let person = fit(pen, flyer.person, { size: 46, min: 34, weight: 600, width: WIDE, lines: 2 });
  let team = fit(pen, flyer.team, { size: 160, min: 84, weight: 900, width: WIDE, lines: 3 });
  for (let now = 150; now > 40 && heightOf([team, person], 8) > room; now -= 10) {
    team = fit(pen, flyer.team, { size: now, min: Math.min(now, 60), weight: 900, width: WIDE, lines: 3 });
    if (now < 90) person = fit(pen, flyer.person, { size: 38, min: 30, weight: 600, width: WIDE, lines: 2 });
  }
  putFitted(pen, person, EDGE, putFitted(pen, team, EDGE, y, WHITE) + 8, SOFT);

  // The points.
  y = waveTop + 88;
  const number = widthOf(pen, flyer.points, pointsSize, 900);
  put(pen, flyer.points, EDGE - 6, y + pointsSize * 0.76, { size: pointsSize, weight: 900, color: PURPLE });
  put(pen, flyer.unit, EDGE + number + 14, y + pointsSize * 0.76, { size: 64, weight: 800, color: PURPLE });
  y += pointsSize * 0.76 + 36;

  // The place, and the captain when we know who it was.
  const { captain } = flyer;
  const width = captain ? (WIDE - 24) / 2 : WIDE;
  drawStat(pen, EDGE, y, width, statHeight, "Place", flyer.place, flyer.placeOf);
  if (captain) drawStat(pen, EDGE + width + 24, y, width, statHeight, captain.label, captain.name, captain.sum ?? "");
  y += statHeight + 24;

  box(pen, EDGE, y, WIDE, factHeight, [8, 44, 8, 8], PURPLE);
  putFitted(pen, fact, EDGE + 36, y + 30, WHITE);

  put(pen, SITE, W - EDGE, footY, { size: 36, weight: 800, color: PURPLE, align: "right" });
}

function drawStat(pen: Pen, x: number, y: number, width: number, height: number, label: string, value: string, more: string) {
  box(pen, x, y, width, height, [8, 32, 8, 8], WHITE);
  const inner = width - 56;
  const main = fit(pen, value, { size: 58, min: 32, weight: 900, width: inner, lines: 1 });
  put(pen, label, x + 28, y + 46, { size: 32, weight: 600, color: PURPLE });
  putFitted(pen, main, x + 28, y + 84 - main.height / 2 + 8, PURPLE);
  putBase(pen, more, x + 28, y + height - 26, 32, inner, PURPLE);
}
