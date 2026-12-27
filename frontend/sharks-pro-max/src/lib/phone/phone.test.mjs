// Which card a phone shows, and when.
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { chooseCard } = await import("./cards.ts");
const { dayOf } = await import("./memory.ts");

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-27T12:00:00Z");
const android = { device: { isIphone: false, isInstalled: false, canPush: true }, canInstall: true, permission: "default" };
const iphone = { device: { isIphone: true, isInstalled: false, canPush: false }, canInstall: false, permission: "default" };
const iphoneApp = { device: { isIphone: true, isInstalled: true, canPush: true }, canInstall: false, permission: "default" };

test("Android asks for notifications first, and installing waits for another day", () => {
  assert.equal(chooseCard(android, {}, NOW), "notifications");
  const on = { push: { team: 1, checkedOn: "" }, shownOn: dayOf(NOW) };
  assert.equal(chooseCard(android, on, NOW), null);
  assert.equal(chooseCard(android, on, NOW + DAY), "install");
  assert.equal(chooseCard({ ...android, canInstall: false }, on, NOW + DAY), null);
});

test("an iPhone installs first, and gets notifications in the app", () => {
  assert.equal(chooseCard(iphone, {}, NOW), "install");
  assert.equal(chooseCard(iphoneApp, {}, NOW), "notifications");
});

test("not now waits 7 days, and stops after 3 times", () => {
  const memory = (count) => ({ no: { install: { count, at: NOW } } });
  assert.equal(chooseCard(iphone, memory(1), NOW + 6.9 * DAY), null);
  assert.equal(chooseCard(iphone, memory(1), NOW + 7 * DAY), "install");
  assert.equal(chooseCard(iphone, memory(2), NOW + 7 * DAY), "install");
  assert.equal(chooseCard(iphone, memory(3), NOW + 400 * DAY), null);
});

test("no notifications card when the phone blocks it", () => {
  assert.equal(chooseCard({ ...android, permission: "denied" }, {}, NOW), "install");
  assert.equal(chooseCard({ ...iphoneApp, permission: "denied" }, {}, NOW), null);
});

test("the service worker never touches a page or a score", () => {
  const code = readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(code, /["'`]fetch["'`]|\bcaches\b|\bfetch\(|importScripts|indexedDB/);
});
