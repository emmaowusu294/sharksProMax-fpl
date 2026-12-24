// Shared by the tests: a story about me must say "you", in good English.
import assert from "node:assert/strict";

// A story text without the team names, so that digits in a name do not count.
export const withoutTeams = (text) => text.replace(/\u0002[^\u0003]*\u0003/g, "~");

// Every wording: teams only, never a person, and teams are plural: "Red City are".
export function checkTeams(text, entries, where) {
  const rest = withoutTeams(text);
  for (const { managerName } of entries) {
    assert.ok(!rest.includes(managerName), `${where}: names the person ${managerName}. "${text}"`);
  }

  for (const { index, 1: verb } of text.matchAll(/\u0003 (?:now |still )?([a-z]+s)\b/g)) {
    if (["this", "points", "across"].includes(verb)) continue;
    // "The gap to Red City is 3 points" is about the gap.
    const sentence = text.slice(0, index).split(/[.!?] /).pop();
    assert.ok(sentence.startsWith("The gap to "), `${where}: "${verb}" after a team name in "${text}"`);
  }

  assert.doesNotMatch(rest, /\b(person|people|members?)\b/i, `${where}: "${text}"`);
  assert.doesNotMatch(rest, /(?<!gap to )\b(you|they|teams|points) (is|was|has)\b|(?<!-)\b(1|one) (teams|points|players|gameweeks) |\ba [aeio]|\.\.|  /i, `${where}: "${text}"`);
}

// "They got 93. Their average before was 53." A team is never named again in the
// sentence right after its name.
export function checkRepeat(texts, where) {
  const names = (sentence) => Array.from(sentence.matchAll(/\u0002([^\u0003]*)\u0003/g), ([, name]) => name);
  const sentences = texts.join(" ").split(/(?<=[.!?]\u0003?) /);

  for (let i = 1; i < sentences.length; i++) {
    const again = names(sentences[i]).find((name) => names(sentences[i - 1]).includes(name));
    assert.equal(again, undefined, `${where}: names a team twice in a row. "${texts.join(" ")}"`);
  }
}

// Words after "you" that end in an s without being a wrong verb.
const FINE = new Set(["pass", "this", "as", "across", "is"]);

export function checkYou(text, myName, where) {
  assert.ok(!text.includes(myName), `${where}: says my name. "${text}"`);
  assert.doesNotMatch(text, /\u0001/, `${where}: the mark is still there. "${text}"`);
  assert.doesNotMatch(text, /\byou(r|rs)?'s\b|\byou you\b|\byours? is yours\b/i, `${where}: "${text}"`);
  // "You is", "You has", "You leads"
  for (const [, verb] of text.matchAll(/\byou (?:now |still )?([a-z]+s)\b/gi)) {
    assert.ok((FINE.has(verb) && verb !== "is") || text.includes("The gap to you is"), `${where}: "you ${verb}" in "${text}"`);
  }
  // A sentence starts with a capital letter.
  assert.doesNotMatch(text, /(^|[.!?] )you/, `${where}: "${text}"`);
}

// Jokes that nobody understood without an explanation.
const OLD_JOKES = /leftovers|two at a time|sharing a seat|armband is looking|table that|closes the door|not giving it back|mascot|splits the group|from the spot|saw red|early bath|the plates|book a shared/i;

// The headline must say who or what it is about: a name, a number or all of us.
export function checkPlain(headline, names, where) {
  const isClear =
    names.some((name) => name && headline.includes(name)) ||
    /\d|\u0001|\b(we|us|our|yours?|you|season|week|gameweek|month|place|points|entries|members|match|matches|players|scores|transfers|lead|won|FPL)\b/i.test(headline);
  assert.ok(isClear, `${where}: what is this about? "${headline}"`);
  assert.doesNotMatch(headline, OLD_JOKES, where);
  assert.ok(headline.length <= 130, `${where}: too long. "${headline}"`);
}
