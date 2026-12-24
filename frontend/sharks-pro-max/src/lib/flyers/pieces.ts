import { FIN, WAVE } from "../shapes";
import { put, widthOf, type Fitted, type Pen } from "./text";

// The sizes, colours and small pieces that every flyer is made of.

export type Shape = "normal" | "tall";

export const SIZES: Record<Shape, { width: number; height: number }> = {
  // For the group.
  normal: { width: 1080, height: 1350 },
  // For WhatsApp Status.
  tall: { width: 1080, height: 1920 },
};

export const W = 1080;
export const EDGE = 72;
export const WIDE = W - 2 * EDGE;

// WhatsApp puts its own things over the top and the bottom of a Status, so the
// words stay away from there.
export const TOP: Record<Shape, number> = { normal: 64, tall: 260 };
export const BOTTOM: Record<Shape, number> = { normal: 64, tall: 330 };

export const SITE = "sharkspromax.vercel.app";

// The colours of the website. Green = the winner, cyan = you.
export const PURPLE = "#2a0c66";
export const VIOLET = "#7f4bf0";
export const FIN_BACK = "#4a1fa8";
export const FIN_FRONT = "#6a35dc";
export const SOFT = "#d5c8f5";
export const GREEN = "#7cf043";
export const GREEN_LIGHT = "#b0ff74";
export const GREEN_DEEP = "#4fd62a";
export const CYAN = "#35e3f7";
export const CYAN_LIGHT = "#8ff1fc";
export const WHITE = "#fff";
export const LILAC = "#e4d9fa";
export const LILAC_LIGHT = "#f4f0fd";
export const LILAC_DEEP = "#b797f2";
export const CYAN_DEEP = "#17bcd4";
// Only for points that were taken off.
export const PINK = "#ff8fbf";
export const PINK_LIGHT = "#ffb7d6";
export const PINK_DEEP = "#ff4f9a";

export function shape(pen: Pen, path: string, x: number, y: number, scaleX: number, scaleY: number, color: string) {
  pen.ctx.save();
  pen.ctx.translate(x, y);
  pen.ctx.scale(scaleX, scaleY);
  pen.ctx.fillStyle = color;
  pen.ctx.fill(new Path2D(path));
  pen.ctx.restore();
}

// "bottom" is where the fin leaves the water.
export const fin = (pen: Pen, x: number, bottom: number, size: number, color: string) =>
  shape(pen, FIN, x, bottom - size, size / 400, size / 400, color);

// A wave with everything below it, down to "end".
export function sea(pen: Pen, top: number, end: number, height: number, color: string) {
  shape(pen, WAVE, 0, top, W / 520, height / 60, color);
  pen.ctx.fillStyle = color;
  pen.ctx.fillRect(0, top + height - 1, W, end - top - height + 1);
}

export function box(pen: Pen, x: number, y: number, width: number, height: number, corners: number[], color: string) {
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

export function drawHead(pen: Pen, y: number, label: string) {
  put(pen, "Sharks Pro Max", EDGE, y + 36, { size: 44, weight: 900, color: WHITE });
  put(pen, label, W - EDGE, y + 36, { size: 40, weight: 700, color: WHITE, align: "right" });
}

// "Not final", in a white box. Gives back where it ends.
export function drawWarning(pen: Pen, text: string, y: number): number {
  const width = widthOf(pen, text, 48, 900);
  box(pen, EDGE, y, width + 56, 80, [8, 28, 8, 8], WHITE);
  put(pen, text, EDGE + 28, y + 57, { size: 48, weight: 900, color: PURPLE });
  return y + 80;
}

export const heightOf = (parts: Fitted[], gap: number) =>
  parts.reduce((sum, part) => sum + part.height, 0) + gap * (parts.length - 1);

export function drawFoot(pen: Pen, text: string, y: number, color: string) {
  put(pen, SITE, W - EDGE, y, { size: 36, weight: 800, color, align: "right" });
  putBase(pen, text, EDGE, y, 34, WIDE - widthOf(pen, SITE, 36, 800) - 30, color);
}

// One line that gets smaller when it is too long.
export function putBase(pen: Pen, text: string, x: number, y: number, size: number, width: number, color: string, weight = 600) {
  let now = size;
  while (now > 20 && widthOf(pen, text, now, weight) > width) now -= 1;
  put(pen, text, x, y, { size: now, weight, color });
}
