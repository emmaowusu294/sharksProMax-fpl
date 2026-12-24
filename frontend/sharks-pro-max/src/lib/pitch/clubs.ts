// The colours of every club's shirt, by FPL's short name. Our own plain shirts:
// no badges, stripes or sponsors. To add a club, add one line.

export interface Shirt {
  body: string;
  sleeves: string;
  // The collar and the ends of the sleeves.
  trim: string;
}

export const SHIRTS: Record<string, Shirt> = {
  ARS: { body: "#e0212f", sleeves: "#ffffff", trim: "#e0212f" },
  AVL: { body: "#7a1f3d", sleeves: "#9ccbee", trim: "#9ccbee" },
  BHA: { body: "#1f5fd0", sleeves: "#ffffff", trim: "#1f5fd0" },
  BOU: { body: "#c8102e", sleeves: "#1c1c1f", trim: "#1c1c1f" },
  BRE: { body: "#ffffff", sleeves: "#d8232a", trim: "#1c1c1f" },
  CHE: { body: "#1a48c4", sleeves: "#1a48c4", trim: "#ffffff" },
  COV: { body: "#7cc4f0", sleeves: "#7cc4f0", trim: "#ffffff" },
  CRY: { body: "#1d4fb4", sleeves: "#d3202f", trim: "#d3202f" },
  EVE: { body: "#0f3fae", sleeves: "#0f3fae", trim: "#f4c61f" },
  FUL: { body: "#ffffff", sleeves: "#ffffff", trim: "#1c1c1f" },
  HUL: { body: "#f59a1d", sleeves: "#1c1c1f", trim: "#f59a1d" },
  IPS: { body: "#2a56c8", sleeves: "#ffffff", trim: "#d3202f" },
  LEE: { body: "#ffffff", sleeves: "#ffffff", trim: "#1f4fc0" },
  LIV: { body: "#c4122b", sleeves: "#c4122b", trim: "#f4e3c0" },
  MCI: { body: "#7cc0ea", sleeves: "#7cc0ea", trim: "#17335f" },
  MUN: { body: "#da1f26", sleeves: "#da1f26", trim: "#1c1c1f" },
  NEW: { body: "#1c1c1f", sleeves: "#ffffff", trim: "#1c1c1f" },
  NFO: { body: "#d5162a", sleeves: "#d5162a", trim: "#ffffff" },
  SUN: { body: "#e4252d", sleeves: "#ffffff", trim: "#1c1c1f" },
  TOT: { body: "#ffffff", sleeves: "#17265c", trim: "#17265c" },
};

// For a club that is not in the list, or when we do not know the club.
export const NEUTRAL: Shirt = { body: "#c9bfe0", sleeves: "#a99bcb", trim: "#5f4a8c" };

export const getShirt = (clubCode: string): Shirt => SHIRTS[clubCode] ?? NEUTRAL;
