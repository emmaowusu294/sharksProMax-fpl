// A long team name goes to a new line in a good place. Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { splitLetters, splitName, splitWord } from "./teamName.ts";

const NAMES = ["ingrams_bro1_fc", "Team M", "B1N£Y F.C", "Can U Spell Svolazi", "Supercalifragilistic", "a_b_c", "We United ❤️", "11:11", "x", "FC_a", "The-Very-Long-Name-of-a-Team", "نادي الأسماك"];

test("no part of a name can stand alone with one letter", () => {
  assert.deepEqual(splitWord("ingrams_bro1_fc"), ["ingrams_", "bro1_fc"]);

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
  assert.deepEqual(splitName("The Blacklist").map((word) => word.map((part) => part.text)), [["The"], ["Black", "list"]]);
  assert.deepEqual(splitName("Go Eze On Mee").map((word) => word.length), [1, 1, 1, 1]);
});
