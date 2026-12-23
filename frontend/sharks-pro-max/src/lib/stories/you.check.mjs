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
