// The link of the WhatsApp group may only be in src/lib/links.ts.
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

test("the WhatsApp link is in one file only", () => {
  const src = new URL("../../", import.meta.url);
  const found = readdirSync(src, { recursive: true })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /\.(tsx?|mjs|css)$/.test(file) && !file.endsWith("links.test.mjs"))
    .filter((file) => readFileSync(new URL(file, src), "utf8").includes("chat.whatsapp.com"));

  assert.deepEqual(found, ["lib/links.ts"]);
});
