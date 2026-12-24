import type { StoryFlyer, StorySide } from "./facts";
import {
  BOTTOM, CYAN, CYAN_DEEP, CYAN_LIGHT, EDGE, FIN_BACK, FIN_FRONT, GREEN, GREEN_DEEP, GREEN_LIGHT, LILAC, LILAC_DEEP,
  LILAC_LIGHT, PINK, PINK_DEEP, PINK_LIGHT, PURPLE, SITE, SIZES, SOFT, TOP, VIOLET, W, WHITE, WIDE,
  drawFoot, drawHead, drawWarning, fin, putBase, sea, type Shape,
} from "./pieces";
import { fit, fitSentence, put, putFitted, putSentence, widthOf, type Pen, type Sentence } from "./text";

// The three designs for a story. Each one has its own hero: the number, the
// words, or the two teams.

// The sea, the fin in it, and the deep wave.
export const TONES: Record<StoryFlyer["tone"], [sea: string, light: string, deep: string]> = {
  win: [GREEN, GREEN_LIGHT, GREEN_DEEP],
  mine: [CYAN, CYAN_LIGHT, CYAN_DEEP],
  off: [PINK, PINK_LIGHT, PINK_DEEP],
  calm: [LILAC, LILAC_LIGHT, LILAC_DEEP],
};

// A team name on a light panel, and on the purple.
const TEAM_PURPLE = "#5a1fc2";
export const TEAM_LILAC = "#b79bff";

export function drawStory(pen: Pen, flyer: StoryFlyer, size: Shape) {
  if (flyer.design === "versus" && flyer.sides) drawVersus(pen, flyer, flyer.sides, size);
  else if (flyer.design === "number" && flyer.figure) drawNumber(pen, flyer, flyer.figure, size);
  else drawHeadline(pen, flyer, size);
}

export interface Words {
  headline: Sentence;
  detail: Sentence;
  height: number;
}

const GAP = 22;

// The headline and the detail. "scale" makes both smaller until they fit.
export function planWords(pen: Pen, flyer: Pick<StoryFlyer, "headline" | "detail">, scale: number, big: number, small: number, lines: number, width = WIDE): Words {
  const headline = fitSentence(pen, flyer.headline, {
    size: big * scale, min: Math.min(big, 60) * scale, weight: 900, width, lines,
  });
  const detail = fitSentence(pen, flyer.detail, {
    size: Math.max(36, small * scale), min: 36, weight: 600, width, lines: 6,
  });

  return { headline, detail, height: headline.fitted.height + (flyer.detail ? GAP + detail.fitted.height : 0) };
}

export function putWords(pen: Pen, { headline, detail }: Words, y: number, colors: { words: string; team: (name: string) => string; detail: string }): number {
  const end = putSentence(pen, headline, EDGE, y, colors.words, colors.team);
  return detail.text ? putSentence(pen, detail, EDGE, end + GAP, colors.detail, () => colors.detail) : end;
}

// Tries the biggest size first, then smaller ones, until it fits.
export function shrink<T>(make: (scale: number) => T, isOk: (plan: T) => boolean): T {
  let plan = make(1);
  for (let scale = 0.95; scale > 0.35 && !isOk(plan); scale -= 0.05) plan = make(scale);
  return plan;
}

const putTag = (pen: Pen, text: string, y: number, color: string) => {
  putBase(pen, pen.safe(text), EDGE, y + 36, 42, WIDE, color, 700);
  return y + 60;
};

// ------------------------------------------------------------- Big number

// The number stands in the sea, as high as there is room for.
function drawNumber(pen: Pen, flyer: StoryFlyer, figure: string, size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];
  const isTall = size === "tall";
  const [color, light, deep] = TONES[flyer.tone];

  const waveTop = top + (isTall ? 210 : 116);
  const start = waveTop + 92;
  const end = footY - 128;
  const above = (flyer.warning ? 80 + 20 : 0) + (flyer.tag ? 60 : 0);

  // The words take what they need, and the number gets the rest.
  const least = isTall ? 330 : 260;
  const words = shrink(
    (scale) => planWords(pen, flyer, scale, 88, 46, 4),
    (plan) => plan.height <= end - start - above - least - 110,
  );
  const room = end - start - above - words.height - 110;
  // One size for the number and the word below it. "26 Dec" is wide.
  const widest = (WIDE * 100) / widthOf(pen, figure, 100, 900);
  const numberSize = Math.min(widest, room / 0.74, 620);
  const numberHeight = numberSize * 0.74;
  const spare = end - start - above - words.height - 110 - numberHeight;

  fin(pen, 540, waveTop + 70, isTall ? 260 : 150, FIN_BACK);
  fin(pen, 790, waveTop + 74, isTall ? 190 : 108, FIN_FRONT);
  sea(pen, waveTop - 34, waveTop + 100, 90, VIOLET);
  sea(pen, waveTop, height, 84, color);
  fin(pen, W - 430, end + 90, 560, light);
  sea(pen, end + 24, height, 60, deep);
  sea(pen, end + 44, height, 62, PURPLE);

  drawHead(pen, top, flyer.label);

  let y = start + spare / 2;
  if (flyer.warning) y = drawWarning(pen, flyer.warning, y) + 20;
  if (flyer.tag) y = putTag(pen, flyer.tag, y, PURPLE);

  // The digits lean a little to the left in their own box.
  put(pen, figure, EDGE - numberSize * 0.03, y + numberHeight, { size: numberSize, weight: 900, color: PURPLE });
  y += numberHeight;
  if (flyer.unit) putBase(pen, flyer.unit, EDGE, y + 66, 60, WIDE, PURPLE, 800);
  putWords(pen, words, y + 110, { words: PURPLE, team: () => TEAM_PURPLE, detail: PURPLE });

  drawFoot(pen, "", footY, WHITE);
}

// --------------------------------------------------------------- Headline

// Large words on deep purple, with the sea far below.
function drawHeadline(pen: Pen, flyer: StoryFlyer, size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];
  const isTall = size === "tall";
  const [color, light] = TONES[flyer.tone];

  const waveTop = footY - (isTall ? 190 : 150);
  const start = top + (isTall ? 130 : 106);
  // The fins come up behind the last words, dark enough to read over.
  const end = waveTop - 50;
  const above = (flyer.warning ? 80 + 30 : 0) + (flyer.tag ? 60 : 0);

  const words = shrink(
    (scale) => planWords(pen, flyer, scale, isTall ? 172 : 156, 54, 7),
    (plan) => plan.height <= end - start - above,
  );

  fin(pen, 420, waveTop + 70, isTall ? 640 : 470, "#35127c");
  fin(pen, 790, waveTop + 74, isTall ? 400 : 300, FIN_BACK);
  sea(pen, waveTop - 40, waveTop + 120, 96, VIOLET);
  sea(pen, waveTop, height, 88, color);
  fin(pen, EDGE - 40, height, isTall ? 260 : 130, light);

  drawHead(pen, top, flyer.label);

  let y = start;
  if (flyer.warning) y = drawWarning(pen, flyer.warning, y) + 30;
  if (flyer.tag) y = putTag(pen, flyer.tag, y, SOFT);
  // A short story stands in the middle and not at the top.
  y += Math.max(0, end - y - words.height) * 0.4;
  putWords(pen, words, y, { words: WHITE, team: (name) => (flyer.heroes.includes(name) ? color : TEAM_LILAC), detail: SOFT });

  put(pen, SITE, W - EDGE, footY, { size: 36, weight: 800, color: PURPLE, align: "right" });
}

// ----------------------------------------------------------------- Versus

interface SidePlan {
  value: number;
  unit: ReturnType<typeof fit>;
  team: ReturnType<typeof fit>;
  person: ReturnType<typeof fit>;
  height: number;
}

const PAD = 48;
const STEP = 86;

// Two panels next to each other. The higher score stands higher.
function drawVersus(pen: Pen, flyer: StoryFlyer, sides: StorySide[], size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];
  const isTall = size === "tall";
  const half = W / 2;
  const inner = half - EDGE - PAD + 12;
  const panelEnd = footY - 76;
  const isLevel = sides.every((side) => side.step === 1);

  const planSide = (side: StorySide, scale: number): SidePlan => {
    const widest = (inner * 100) / widthOf(pen, side.value, 100, 900);
    const value = Math.min(widest, 270 * scale);
    const unit = fit(pen, side.unit, { size: 44, min: 36, weight: 700, width: inner, lines: 2 });
    const team = fit(pen, side.team, { size: 74 * scale, min: 44 * scale, weight: 900, width: inner, lines: 4 });
    const person = fit(pen, side.person, { size: 38, min: 32, weight: 600, width: inner, lines: 3 });
    return { value, unit, team, person, height: value * 0.76 + 8 + unit.height + 26 + team.height + 6 + person.height };
  };

  const start = top + (isTall ? 120 : 92);
  const above = (flyer.warning ? 80 + 22 : 0) + (flyer.tag ? 60 : 0);
  // The wave on top of a panel, the space in it, and the step.
  const frame = 84 + 44 + (isLevel ? 0 : STEP) + 40;
  const plan = shrink(
    (scale) => {
      const words = planWords(pen, flyer, scale, 92, 44, 4);
      const plans = sides.map((side) => planSide(side, scale));
      return { words, plans, height: words.height + Math.max(...plans.map((side) => side.height)) };
    },
    (all) => all.height <= panelEnd - start - above - frame,
  );
  const spare = Math.max(0, panelEnd - start - above - frame - plan.height);

  drawHead(pen, top, flyer.label);

  let y = start + Math.min(spare * 0.3, 120);
  if (flyer.warning) y = drawWarning(pen, flyer.warning, y) + 22;
  if (flyer.tag) y = putTag(pen, flyer.tag, y, SOFT);
  y = putWords(pen, plan.words, y, { words: WHITE, team: () => TEAM_LILAC, detail: SOFT });

  // What is left goes above the numbers, up to a point.
  const inside = Math.max(...plan.plans.map((side) => side.height));
  const highest = Math.max(y + 40, panelEnd - inside - 84 - 44 - (isLevel ? 0 : STEP) - 60);

  sides.forEach((side, index) => {
    const { value, unit, team, person } = plan.plans[index];
    const [back, ink] = paint(flyer, side, index);
    const from = highest + (side.step === 2 ? STEP : 0);
    const left = index * half;
    const { ctx } = pen;

    // Each panel is its own piece of sea.
    ctx.save();
    ctx.beginPath();
    ctx.rect(left + (index === 1 ? 5 : 0), 0, half - 5, panelEnd);
    ctx.clip();
    ctx.translate(left, 0);
    ctx.scale(0.5, 1);
    // A fin only where it stays below the words.
    const finSize = Math.min(200, from + 58 - y);
    if (finSize > 110) fin(pen, index === 0 ? 420 : 560, from + 70, finSize, index === 0 ? FIN_BACK : FIN_FRONT);
    sea(pen, from - 26, from + 100, 80, VIOLET);
    sea(pen, from, panelEnd + 10, 80, back);
    ctx.restore();

    const x = index === 0 ? EDGE : half + PAD - 6;
    let line = from + 84 + 30 + value * 0.76;
    put(pen, side.value, x - value * 0.02, line, { size: value, weight: 900, color: ink });
    line = putFitted(pen, unit, x, line + 8, ink) + 26;
    line = putFitted(pen, team, x, line, ink) + 6;
    putFitted(pen, person, x, line, ink);
  });

  drawFoot(pen, "", footY, WHITE);
}

// Green is a winner, cyan is the team that shares it. The others are quiet.
function paint(flyer: StoryFlyer, side: StorySide, index: number): [back: string, ink: string] {
  if (side.isMe) return [CYAN, PURPLE];
  if (flyer.tone === "win" && side.step === 1) return [GREEN, PURPLE];
  return index === 0 ? [LILAC_DEEP, PURPLE] : [LILAC_LIGHT, PURPLE];
}
