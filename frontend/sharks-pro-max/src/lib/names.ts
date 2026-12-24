// FPL sometimes cuts a team name in the middle of an emoji. What is left shows
// up as a box or a black diamond, so we take it out. Real emojis stay.
export function cleanName(name: string, ifEmpty = "No name"): string {
  const clean = name
    // U+FFFD is the black diamond. The others are halves of an emoji, control
    // characters and private characters, which no phone can draw.
    .replace(/[\uFFFD\p{Cs}\p{Cc}\p{Co}]/gu, "")
    // Invisible switches that would turn the rest of the line around.
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, "")
    // The invisible glue between two emojis, when there is nothing to glue.
    .replace(/\u200D+(?!\p{Extended_Pictographic})/gu, "")
    .replace(/\s+/g, " ")
    .trim();

  // Some names have only characters that nobody can see.
  return /[^\s\u200B-\u200F\u2060\u2800\u3164\uFE0F\uFEFF]/.test(clean) ? clean : ifEmpty;
}

// For JSON.parse: cleans every person and team name in an answer of the API.
// JSON.parse gives us the whole row as "this". A team without a name gets its
// FPL number, so we can still tell which one it is.
export function cleanNames(this: unknown, key: string, value: unknown): unknown {
  if (typeof value !== "string" || (key !== "teamName" && key !== "managerName")) {
    return value;
  }

  const id = (this as { entryId?: number }).entryId;
  return cleanName(value, key === "teamName" && id ? `Team ${id}` : undefined);
}

// Letters that only look like normal ones, so the computer does not know that
// they are the same: "ø" is an o, and "ʙ" is a small capital B.
const LOOKS_LIKE: Record<string, string> = {
  ø: "o", đ: "d", ð: "d", ł: "l", ħ: "h", ı: "i", ß: "ss", æ: "ae", œ: "oe", þ: "th", "\u2019": "'", "\u2018": "'",
  ᴀ: "a", ʙ: "b", ᴄ: "c", ᴅ: "d", ᴇ: "e", ꜰ: "f", ɢ: "g", ʜ: "h", ɪ: "i", ᴊ: "j", ᴋ: "k", ʟ: "l", ᴍ: "m", ɴ: "n",
  ᴏ: "o", ᴘ: "p", ʀ: "r", ꜱ: "s", ᴛ: "t", ᴜ: "u", ᴠ: "v", ᴡ: "w", ʏ: "y", ᴢ: "z",
};

// "𝐵𝓁𝒶𝒸𝓀" and "Bláck" both become "black".
const simple = (text: string) =>
  text
    .normalize("NFKD")
    // Accents, and characters that nobody can see.
    .replace(/[\p{M}\p{Cf}]/gu, "")
    .toLowerCase()
    .replace(/[^\x20-\x7e]/g, (letter) => LOOKS_LIKE[letter] ?? letter)
    .replace(/\s+/g, " ")
    .trim();

// For every search box: finds a person or a team. Any part of a name will do,
// and with more words each of them must be in one of the names.
export function matchesSearch(search: string, ...names: string[]): boolean {
  const all = simple(names.join(" "));
  return simple(search).split(" ").every((word) => all.includes(word));
}
