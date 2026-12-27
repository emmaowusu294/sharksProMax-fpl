// Finding a team in the search box.
import test from "node:test";
import assert from "node:assert/strict";

const { matchesSearch } = await import("./names.ts");

test("capitals, accents and fancy letters do not matter", () => {
  const found = [
    ["blue", "𝐵𝓁𝓊𝑒 The Other Rovers"], ["k4t", "K4T£Z F.C"], ["K4T£Z", "K4T£Z F.C"], ["LODZ", "Łódź"], ["zizek", "Žižek Đorđe"], ["dorde", "Žižek Đorđe"],
    ["odegaard", "Ødegaard"], ["black", "ʙʟᴀᴄᴋ"], ["black", "ⒷⓁⒶⒸⓀ"], ["black", "Ｂｌａｃｋ"], ["o'shea", "O’Shea"], ["الأسود", "الأسود الشجعان"], ["🦈", "🦈 Sharks"],
  ];
  for (const [search, name] of found) assert.ok(matchesSearch(search, name, "Somebody"), `${search} finds ${name}`);
});

test("any part of the team or the person, and more words in any order", () => {
  assert.ok(matchesSearch("rain", "Wonderful Rain", "Ebo Tola"));
  assert.ok(matchesSearch("ebo rain", "Wonderful Rain", "Ebo Tola"));
  assert.ok(matchesSearch("  TOLA ", "Wonderful Rain", "Ebo Tola"));
  assert.ok(matchesSearch("", "Wonderful Rain", "Ebo Tola"));
  assert.ok(!matchesSearch("rains", "Wonderful Rain", "Ebo Tola"));
  assert.ok(!matchesSearch("ebo rovers", "Wonderful Rain", "Ebo Tola"));
});
