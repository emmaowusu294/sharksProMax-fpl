// Turns a story about me into words for me: "Kwame leads by 2" becomes
// "You lead by 2".
//
// While a story is being written, this mark stands in the place of my name.
// speak() then changes the mark into "you" and makes the verb fit.
export const ME = "\u0001";

export const isMe = (name: string) => name === ME;

const VERBS: Record<string, string> = {
  is: "are", was: "were", has: "have", does: "do", goes: "go", passes: "pass", finishes: "finish",
};
// These only lose the "s". A new one in a story must be added here, and the
// test fails until it is.
for (const verb of ["answers", "beats", "believes", "belongs", "chases", "gets", "holds", "keeps", "leads",
  "moves", "needs", "plays", "pulls", "raises", "returns", "stays", "stretches", "takes", "turns", "wants", "wins"]) {
  VERBS[verb] = verb === "stretches" ? "stretch" : verb.slice(0, -1);
}

const fixVerb = (verb: string) => VERBS[verb] ?? verb;

export function speak(text: string): string {
  if (!text.includes(ME)) return text;

  // One sentence at a time, because "and has" only belongs to me when the
  // sentence starts with me.
  return text
    .split(/(?<=[.!?]) /)
    .map((sentence) => {
      const words = sentence
        .replace(new RegExp(`${ME}'s(?=[.!?]|$)`, "g"), "yours")
        .replace(new RegExp(`${ME}'s`, "g"), "your")
        .replace(new RegExp(`${ME} (?:(now|still) )?([a-z]+)`, "g"), (_, extra, verb) =>
          `${ME} ${extra ? `${extra} ` : ""}${fixVerb(verb)}`);

      const mine = words.startsWith(ME)
        ? words.replace(/\b(and|but) (?:(now|still) )?(is|was|has|needs)\b/g, (_, link, extra, verb) =>
            `${link} ${extra ? `${extra} ` : ""}${fixVerb(verb)}`)
        : words;

      const said = mine.replace(new RegExp(ME, "g"), "you");
      return /^you/.test(said) ? `Y${said.slice(1)}` : said;
    })
    .join(" ");
}
