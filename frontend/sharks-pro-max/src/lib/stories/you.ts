// How a team is named inside a story.
//
// While a story is being written, every team name sits between two marks that
// nobody can see. That way the page knows which words are a team name, and can
// colour them or make them bold. See components/stories/StoryText.tsx.
//
// My own team is only the mark ME. speak() turns it into "you". Teams are
// plural, like in football commentary: "Red City lead by 2" becomes "You lead by
// 2", so the verb never has to change.
export const ME = "\u0001";
const START = "\u0002";
const END = "\u0003";
// Two teams can have the same name. The second one carries this mark.
const TWIN = "\u0004";

const TEAM = /\u0002([^\u0003\u0004]*)(\u0004*)\u0003/g;

export const isMe = (name: string) => name === ME;

export const markTeam = (name: string, twin = 0) => `${START}${name}${TWIN.repeat(twin)}${END}`;

// "Red City's bench", "Rovers' bench", "your bench"
export function own(name: string): string {
  return /s[\u0003\u0004]+$/i.test(name) ? `${name}'` : `${name}'s`;
}

// "They won with 88", or "You won with 88" when it is my team.
export function wordsFor(name: string) {
  const mine = name.includes(ME);

  return {
    they: mine ? ME : "they",
    They: mine ? ME : "They",
    them: mine ? ME : "them",
    their: mine ? `${ME}'s` : "their",
    Their: mine ? `${ME}'s` : "Their",
  };
}

// A story about me, for people who do not know who "you" is: "You need 5 points"
// becomes "Red City need 5 points". Run it before speak().
export function forOthers(texts: string[], name: string): string[] {
  let isNamed = false;
  // At the start of a sentence "they" could be the other team. So with a second
  // team in the story we write the name there.
  const hasOther = texts.some((text) => text.split(name).join("").includes(START));

  const change = (word: string, next: string) => {
    const isStart = word[0] === "Y";
    const isOwner = word.toLowerCase().startsWith("your");
    if (!isNamed || (isStart && hasOther)) {
      isNamed = true;
      return isOwner ? own(name) : name;
    }
    if (isStart) return isOwner ? "Their" : "They";
    if (word === "yours") return "theirs";
    if (isOwner) return "their";
    // "so they can still get there", but "far ahead of them".
    return /^ (are|can|do|gain|go|had|have|lead|need|play|scored|still|were)\b/.test(next) ? "they" : "them";
  };

  return texts.map((text) =>
    // "Say thank you" is not about anybody.
    text.replace(/(?<!thank )\b(yours?|you)\b/gi, (word, _, at: number) => change(word, text.slice(at + word.length))),
  );
}

// Finishes the texts of ONE story: "you" for me, and "the other United" when
// two teams with the same name are in it.
export function speak(...texts: string[]): string[] {
  const met = new Map<string, string>();

  return texts.map((text) =>
    text
      .replace(TEAM, (_, name: string, twin: string) => {
        if (!met.has(name)) met.set(name, twin);
        return `${met.get(name) === twin ? "" : "the other "}${markTeam(name)}`;
      })
      // A sentence starts with a capital letter.
      .replace(/(^|[.!?] )the other \u0002/g, `$1The other ${START}`)
      .replace(/(^|[.!?] )\u0001's/g, "$1Your")
      .replace(/(^|[.!?] )\u0001/g, "$1You")
      .replace(/\u0001's(?=[.!?]|$)/g, "yours")
      .replace(/\u0001's/g, "your")
      .replace(/\u0001/g, "you")
      // "ahead of Blue F.C.." has one dot too many.
      .replace(/([.!?])\u0003\./g, `$1${END}`),
  );
}

// The parts of a text, for the page.
export function splitTeams(text: string): { text: string; isTeam: boolean }[] {
  return text
    .split(/(\u0002[^\u0003]*\u0003)/)
    .filter(Boolean)
    .map((part) =>
      part.startsWith(START) ? { text: part.slice(1, -1), isTeam: true } : { text: part, isTeam: false });
}

// Arabic and Hebrew run from right to left. These two invisible characters stop
// such a name from turning around the words and numbers next to it.
export const isolate = (name: string) =>
  /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(name) ? `\u2068${name}\u2069` : name;

// Without the marks, for WhatsApp and for screen readers.
export const plain = (text: string) =>
  splitTeams(text).map((part) => (part.isTeam ? isolate(part.text) : part.text)).join("");
