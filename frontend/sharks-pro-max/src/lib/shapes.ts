// Our own shapes: a shark fin and a wave, drawn by hand as curves. The pages
// and the flyers use the same ones.

// 400 by 400. The front edge swells out, the tip leans back, the back edge
// curves in.
export const FIN = "M0 400C40 250 130 70 340 0C292 118 300 268 392 400Z";

// 520 by 60, flat at the bottom.
export const WAVE = "M0 34C76 2 160 0 248 24S420 58 520 14V60H0Z";

// Our own plain shirt, 64 by 60.
export const SHIRT = {
  whole: "M22 5 6 13 1 29l12 5 3-7v30h32V27l3 7 12-5-5-16-16-8c-3 7-17 7-20 0Z",
  sleeves: "M22 5 6 13 1 29l12 5 3-7V12ZM42 5l16 8 5 16-12 5-3-7V12Z",
  cuffs: "m1 29 12 5 1.4-3.4-12-5ZM63 29l-12 5-1.4-3.4 12-5Z",
  collar: "M22 5c3 7 17 7 20 0l-3.6-1.4c-2 3.6-10.8 3.6-12.8 0Z",
};

// Our pitch is water, 100 by 120: the stripes are waves. It stretches with the
// pitch.
export const WATER = {
  waves: [12, 42, 72, 102].map((y) => `M0 ${y}c14-5 32-5 50 0s36 5 50 0v15c-14 5-32 5-50 0s-36-5-50 0Z`),
  lines: ["M24 0v17h52V0M38 0v7h24V0M40 17c3 5 17 5 20 0", "M0 119.5h100M34 120c2-13 30-13 32 0"],
};
