// FPL sometimes cuts a team name in the middle of an emoji. What is left shows
// up as a box or a black diamond, so we take it out. Real emojis stay.
export function cleanName(name: string): string {
  const clean = name
    // U+FFFD is the black diamond. The others are halves of an emoji, control
    // characters and private characters, which no phone can draw.
    .replace(/[\uFFFD\p{Cs}\p{Cc}\p{Co}]/gu, "")
    // The invisible glue between two emojis, when there is nothing to glue.
    .replace(/\u200D+(?!\p{Extended_Pictographic})/gu, "")
    .replace(/\s+/g, " ")
    .trim();

  return clean || "No name";
}

// For JSON.parse: cleans every person and team name in an answer of the API.
export function cleanNames(key: string, value: unknown): unknown {
  return (key === "teamName" || key === "managerName") && typeof value === "string"
    ? cleanName(value)
    : value;
}
