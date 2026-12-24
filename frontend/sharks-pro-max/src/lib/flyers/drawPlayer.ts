import { getShirt } from "../pitch/clubs";
import { SHIRT } from "../shapes";
import type { PitchPlayer } from "./pitch";
import { GREEN, LILAC_DEEP, PINK, PURPLE, SOFT, WHITE, box, shape } from "./pieces";
import { put, widthOf, type Pen, type Stretch } from "./text";

// One player: the shirt, the name and the points. The same as on the pages,
// with bigger letters.

const DARK = "#1a0647";
const NAME = 50;
const VALUE = 46;
// What a player needs below the shirt.
export const WORDS = NAME + VALUE;

export function drawShirt(pen: Pen, clubCode: string, x: number, y: number, width: number) {
  const { ctx } = pen;
  const { body, sleeves, trim } = getShirt(clubCode);
  const scale = width / 64;
  const whole = new Path2D(SHIRT.whole);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  // The white line keeps every colour clear of the pitch.
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 5;
  ctx.stroke(whole);
  ctx.restore();

  shape(pen, SHIRT.whole, x, y, scale, scale, body);
  shape(pen, SHIRT.sleeves, x, y, scale, scale, sleeves);
  shape(pen, SHIRT.cuffs, x, y, scale, scale, trim);
  shape(pen, SHIRT.collar, x, y, scale, scale, trim);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 1.4;
  ctx.stroke(whole);
  ctx.restore();
}

// One line in narrow letters. A very long name gets narrower ones first, and
// only then smaller ones.
export function putName(pen: Pen, raw: string, x: number, y: number, size: number, width: number, color: string, align: "left" | "center" = "center") {
  const text = pen.safe(raw);
  let stretch: Stretch = "condensed";
  let now = size;

  if (widthOf(pen, text, now, 800, stretch) > width) stretch = "extra-condensed";
  while (now > 18 && widthOf(pen, text, now, 800, stretch) > width) now -= 1;
  put(pen, text, x, y, { size: now, weight: 800, color, align, stretch });
}

interface Place {
  // The middle of the player, and the top of the shirt.
  x: number;
  y: number;
  width: number;
  shirt: number;
  // The bright colour and its light version, for who stands out.
  bright: [color: string, light: string];
  hasStars: boolean;
}

export function drawPlayer(pen: Pen, player: PitchPlayer, { x, y, width, shirt, bright, hasStars }: Place) {
  const { ctx } = pen;
  const left = x - width / 2;
  const high = (shirt * 60) / 64;
  const nameTop = y + high + 2;
  const isQuiet = hasStars && !player.isStar;
  const isStar = hasStars && player.isStar;
  const waits = player.state === "waiting" || player.state === "none";

  // Only the shirt fades, so the words stay easy to read.
  ctx.save();
  ctx.globalAlpha = waits ? 0.45 : isQuiet ? 0.72 : 1;
  drawShirt(pen, player.clubCode, x - shirt / 2, y, shirt);
  ctx.restore();

  box(pen, left, nameTop, width, NAME, [4, 16, 0, 0], isStar ? bright[0] : isQuiet ? "#d9cdf4" : WHITE);
  putPlayerName(pen, player.name, x, nameTop, width - 12);

  const valueTop = nameTop + NAME;
  box(pen, left, valueTop, width, VALUE, [0, 0, 6, 6], waits ? LILAC_DEEP : DARK);
  if (waits) putName(pen, player.value, x, valueTop + 34, 34, width - 12, PURPLE);
  else putPoints(pen, player, x, valueTop + 36, isStar ? bright[1] : isQuiet ? SOFT : WHITE);

  // On a small shirt they stand a little further out, so you still see it.
  const side = Math.max(shirt / 2, 42);
  if (player.badge) dot(pen, player.badge, x + side - 2, y + 8, WHITE);
  if (player.isTripled) dot(pen, "TC", x - side - 8, y + 8, PINK);
  if (player.swap) arrow(pen, player.swap, x - side + 4, y + high - 18);
}

// Nearly every name fits on one line. A very long one gets two smaller lines.
function putPlayerName(pen: Pen, name: string, x: number, top: number, width: number) {
  const [first, ...rest] = name.split(/(?<=-)|\s/);
  const isLong = widthOf(pen, name, 27, 800, "extra-condensed") > width;

  if (!isLong || rest.length === 0) {
    putName(pen, name, x, top + 38, 38, width, PURPLE);
    return;
  }
  putName(pen, first, x, top + 23, 24, width, PURPLE);
  putName(pen, rest.join(" ").replace(/- /g, "-"), x, top + 45, 24, width, PURPLE);
}

function putPoints(pen: Pen, { value, state, isStruck }: PitchPlayer, x: number, y: number, color: string) {
  put(pen, value, x, y, { size: 40, weight: 900, color, align: "center" });
  const half = widthOf(pen, value, 40, 900) / 2;
  pen.ctx.fillStyle = PINK;

  // Playing right now.
  if (state === "playing") {
    pen.ctx.beginPath();
    pen.ctx.arc(x - half - 20, y - 13, 9, 0, Math.PI * 2);
    pen.ctx.fill();
  }
  if (isStruck) pen.ctx.fillRect(x - half - 9, y - 16, half * 2 + 18, 5);
}

// The light behind a player who stands out. All of these come first, so they
// never fall over the words of another line.
export function drawGlow(pen: Pen, x: number, y: number, shirt: number, color: string) {
  const { ctx } = pen;
  const size = Math.max(shirt * 1.2, 124);
  const light = ctx.createRadialGradient(x, y, size * 0.2, x, y, size);
  light.addColorStop(0, `${color}e6`);
  light.addColorStop(1, `${color}00`);
  ctx.fillStyle = light;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}

// The round letters on a shirt: C, V and TC.
function dot(pen: Pen, text: string, x: number, y: number, color: string) {
  const width = text.length > 1 ? 58 : 44;
  box(pen, x - width / 2 - 3, y - 25, width + 6, 50, [25, 25, 25, 25], DARK);
  box(pen, x - width / 2, y - 22, width, 44, [22, 22, 22, 22], color);
  put(pen, text, x, y + 11, { size: 30, weight: 900, color: PURPLE, align: "center" });
}

// An automatic substitution: a green arrow up for in, a pink one down for out.
function arrow(pen: Pen, direction: "in" | "out", x: number, y: number) {
  const { ctx } = pen;
  box(pen, x - 23, y - 23, 46, 46, [23, 23, 23, 23], DARK);
  box(pen, x - 20, y - 20, 40, 40, [20, 20, 20, 20], direction === "in" ? GREEN : PINK);

  const up = direction === "in" ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(x, y - up * 11);
  ctx.lineTo(x, y + up * 11);
  ctx.moveTo(x - 9, y + up * 2);
  ctx.lineTo(x, y + up * 11);
  ctx.lineTo(x + 9, y + up * 2);
  ctx.strokeStyle = PURPLE;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}
