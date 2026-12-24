import { drawShirt, putName } from "./drawPlayer";
import { TEAM_LILAC, planWords, putWords, shrink } from "./drawStory";
import type { CompareFlyer, CompareSide } from "./pitch";
import {
  BOTTOM, EDGE, FIN_BACK, FIN_FRONT, GREEN, LILAC_DEEP, LILAC_LIGHT, PURPLE, SIZES, SOFT, TOP, VIOLET, W, WHITE,
  drawFoot, drawHead, drawWarning, fin, sea, type Shape,
} from "./pieces";
import { fit, put, putFitted, widthOf, type Fitted, type Pen } from "./text";

// Two teams next to each other: both scores, and below them the players who
// made the biggest difference.

const HALF = W / 2;
const PAD = 40;
const INNER = HALF - EDGE - PAD + 14;
const HEADING = 74;
const NOTE = 48;

interface SidePlan {
  value: number;
  team: Fitted;
  person: Fitted;
  // How high the part above the players is.
  height: number;
}

export function drawCompare(pen: Pen, flyer: CompareFlyer, size: Shape) {
  const { height } = SIZES[size];
  const top = TOP[size];
  const footY = height - BOTTOM[size];
  const isTall = size === "tall";
  const start = top + (isTall ? 110 : 86);
  const end = footY - 70;
  const above = flyer.warning ? 80 + 20 : 0;
  const hasNotes = flyer.sides.some((side) => side.chip || side.cost);
  const count = Math.max(...flyer.sides.map((side) => side.players.length), 1);

  const planSide = (side: CompareSide, scale: number): SidePlan => {
    const widest = (INNER * 100) / widthOf(pen, side.points, 100, 900);
    const value = Math.min(widest, (isTall ? 250 : 200) * scale);
    const team = fit(pen, side.team, { size: 62 * scale, min: 40 * scale, weight: 900, width: INNER, lines: 3 });
    const person = fit(pen, side.person, { size: 36, min: 32, weight: 600, width: INNER, lines: 2 });
    return { value, team, person, height: value * 0.76 + 72 + team.height + 4 + person.height + (hasNotes ? NOTE : 0) };
  };

  // The wave on top of the panels, and three players of at least 112.
  const frame = 84 + 22 + HEADING + count * 112 + 24;
  const plan = shrink(
    (scale) => {
      const words = planWords(pen, { headline: flyer.headline, detail: "" }, scale, isTall ? 104 : 88, 40, 3);
      const sides = flyer.sides.map((side) => planSide(side, scale));
      return { words, sides, inside: Math.max(...sides.map((side) => side.height)) };
    },
    ({ words, inside }) => words.height + 26 + inside <= end - start - above - frame,
  );

  drawHead(pen, top, flyer.label);
  let y = start;
  if (flyer.warning) y = drawWarning(pen, flyer.warning, y) + 20;
  y = putWords(pen, plan.words, y, { words: WHITE, team: () => TEAM_LILAC, detail: SOFT });

  const spare = end - y - 26 - frame - plan.inside;
  const rowHeight = 112 + Math.min(34, Math.max(0, spare) / count / 2);
  const from = Math.max(y + 26, end - frame - plan.inside - (rowHeight - 112) * count - (isTall ? 40 : 10));

  flyer.sides.forEach((side, index) => {
    const { ctx } = pen;
    const left = index * HALF;
    // Green is a winner, so never before the end.
    const back = side.isAhead && !flyer.warning ? GREEN : index === 0 ? LILAC_DEEP : LILAC_LIGHT;

    ctx.save();
    ctx.beginPath();
    ctx.rect(left + (index === 1 ? 5 : 0), 0, HALF - 5, end);
    ctx.clip();
    ctx.translate(left, 0);
    ctx.scale(0.5, 1);
    const finSize = Math.min(200, from + 58 - y);
    if (finSize > 100) fin(pen, index === 0 ? 420 : 560, from + 70, finSize, index === 0 ? FIN_BACK : FIN_FRONT);
    sea(pen, from - 24, from + 100, 80, VIOLET);
    sea(pen, from, end + 10, 80, back);
    ctx.restore();

    drawSide(pen, side, plan.sides[index], index === 0 ? EDGE : HALF + PAD - 8, from + 84 + 16, plan.inside, rowHeight);
  });

  drawFoot(pen, "", footY, WHITE);
}

function drawSide(pen: Pen, side: CompareSide, plan: SidePlan, x: number, top: number, inside: number, rowHeight: number) {
  let y = top + plan.value * 0.76;
  put(pen, side.points, x - plan.value * 0.02, y, { size: plan.value, weight: 900, color: PURPLE });
  put(pen, side.unit, x, y + 48, { size: 42, weight: 700, color: PURPLE });
  y = putFitted(pen, plan.team, x, y + 72, PURPLE) + 4;
  y = putFitted(pen, plan.person, x, y, PURPLE);
  const note = [side.chip, side.cost].filter(Boolean).join(", ");
  if (note) putName(pen, note, x, y + 38, 36, INNER, PURPLE, "left");

  // Both lists start at the same height.
  y = top + inside + HEADING;
  pen.ctx.fillStyle = PURPLE;
  pen.ctx.fillRect(x, y - HEADING + 16, INNER, 4);
  put(pen, side.players.length > 0 ? "Biggest difference" : "No extra points", x, y - 12, { size: 38, weight: 800, color: PURPLE });

  for (const player of side.players) {
    drawShirt(pen, player.clubCode, x + 4, y + 10, 92);
    const text = x + 114;
    putName(pen, player.name, text, y + 42, 42, INNER - 114, PURPLE, "left");
    put(pen, player.value, text, y + 92, { size: 52, weight: 900, color: PURPLE });
    if (player.note) {
      const used = widthOf(pen, player.value, 52, 900) + 14;
      putName(pen, player.note, text + used, y + 90, 34, INNER - 114 - used, PURPLE, "left");
    }
    y += rowHeight;
  }
}
