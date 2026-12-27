// A long team name goes to a new line in a good place. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { splitLetters, splitName, splitWord } from "./teamName.ts";

const NAMES = ["rockets_mob7_fc", "Team Q", "K4T£Z F.C", "Can U Smell Victory", "Supercalifragilistic", "a_b_c", "Us Rangers ❤️", "22:22", "x", "FC_a", "The-Very-Long-Name-of-a-Team", "نادي الأسماك"];

test("no part of a name can stand alone with one letter", () => {
  assert.deepEqual(splitWord("rockets_mob7_fc"), ["rockets_", "mob7_fc"]);

  for (const name of NAMES) {
    const words = splitName(name);
    const parts = words.flat();
    // Nothing gets lost.
    assert.equal(words.map((word) => word.map((part) => part.text).join("")).join(" ").replace(/\u00a0/g, " "), name);
    const last = parts[parts.length - 1];
    if (splitLetters(name).length > 2) assert.ok(splitLetters(last.text).length >= 3, `${name}: ${last.text}`);
    // Arabic letters are joined, so we leave those words alone.
    if (/[\u0600-\u06ff]/.test(name)) continue;
    // Only the start of a very long part may break inside.
    for (const { text, isTogether } of parts) assert.ok(isTogether || splitLetters(text).length < 2 || splitLetters(text).length > 4, `${name}: ${text}`);
  }
});

test("a word of a team name stays whole, unless it is long", () => {
  // Every word is on its own, so it goes to the next line before it breaks.
  assert.deepEqual(splitName("The Paperclip").map((word) => word.map((part) => part.text)), [["The"], ["Paper", "clip"]]);
  assert.deepEqual(splitName("Go Sit On Top").map((word) => word.length), [1, 1, 1, 1]);
});
