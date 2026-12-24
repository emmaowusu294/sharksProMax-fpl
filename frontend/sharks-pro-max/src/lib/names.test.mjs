// Finding a team in the search box.
import test from "node:test";
import assert from "node:assert/strict";

const { matchesSearch } = await import("./names.ts");

test("capitals, accents and fancy letters do not matter", () => {
  const found = [
    ["black", "𝐵𝓁𝒶𝒸𝓀 The Better United"], ["b1n", "B1N£Y F.C"], ["B1N£Y", "B1N£Y F.C"], ["LODZ", "Łódź"], ["zizek", "Žižek Đorđe"], ["dorde", "Žižek Đorđe"],
    ["odegaard", "Ødegaard"], ["black", "ʙʟᴀᴄᴋ"], ["black", "ⒷⓁⒶⒸⓀ"], ["black", "Ｂｌａｃｋ"], ["o'shea", "O’Shea"], ["الأسود", "الأسود الشجعان"], ["🦈", "🦈 Sharks"],
  ];
  for (const [search, name] of found) assert.ok(matchesSearch(search, name, "Somebody"), `${search} finds ${name}`);
});

test("any part of the team or the person, and more words in any order", () => {
  assert.ok(matchesSearch("pain", "Beautiful Pain", "Akin Dele"));
  assert.ok(matchesSearch("akin pain", "Beautiful Pain", "Akin Dele"));
  assert.ok(matchesSearch("  DELE ", "Beautiful Pain", "Akin Dele"));
  assert.ok(matchesSearch("", "Beautiful Pain", "Akin Dele"));
  assert.ok(!matchesSearch("pains", "Beautiful Pain", "Akin Dele"));
  assert.ok(!matchesSearch("akin rovers", "Beautiful Pain", "Akin Dele"));
});
