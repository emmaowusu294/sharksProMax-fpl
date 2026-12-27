// A card must wait until Home is there.
import test from "node:test";
import assert from "node:assert/strict";

const { isHomeLoaded, onHomeLoaded, tellHomeIsLoaded } = await import("./home.ts");

test("home tells when it is loaded, and also when somebody leaves", () => {
  const seen = [];
  const stop = onHomeLoaded(() => seen.push(isHomeLoaded()));
  assert.equal(isHomeLoaded(), false);
  tellHomeIsLoaded(true);
  tellHomeIsLoaded(false);
  stop();
  tellHomeIsLoaded(true);
  assert.deepEqual(seen, [true, false]);
});
