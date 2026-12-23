// Shared by the tests: a story about me must say "you", in good English.
import assert from "node:assert/strict";

// Words after "you" that end in an s without being a wrong verb.
const FINE = new Set(["pass", "this", "as", "across", "is"]);

export function checkYou(text, myName, where) {
  assert.ok(!text.includes(myName), `${where}: says my name. "${text}"`);
  assert.doesNotMatch(text, /\u0001/, `${where}: the mark is still there. "${text}"`);
  assert.doesNotMatch(text, /\byou(r|rs)?'s\b|\byou you\b|\byours? is yours\b/i, `${where}: "${text}"`);
  // "You is", "You has", "You leads"
  for (const [, verb] of text.matchAll(/\byou (?:now |still )?([a-z]+s)\b/gi)) {
    assert.ok(FINE.has(verb) && verb !== "is", `${where}: "you ${verb}" in "${text}"`);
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
    /\d|\u0001|\b(we|us|our|you|your|season|week|gameweek|month|place|points|entries|members|match|matches|players|scores|transfers|lead|won|FPL)\b/i.test(headline);
  assert.ok(isClear, `${where}: what is this about? "${headline}"`);
  assert.doesNotMatch(headline, OLD_JOKES, where);
  assert.ok(headline.length <= 130, `${where}: too long. "${headline}"`);
}
