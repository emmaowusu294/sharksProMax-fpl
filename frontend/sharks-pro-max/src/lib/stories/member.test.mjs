// The season story on a member page, and the text for WhatsApp.
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

registerHooks({
  resolve(name, context, next) {
    return next(/^\.{1,2}\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context);
  },
});

const { writeMemberStory } = await import("./member.ts");
const { makeWhatsAppText } = await import("../scores.ts");
const { markTeam, plain } = await import("./you.ts");

const week = (gameweekId, sharksPoints, seasonRank, extra = {}) => ({
  gameweekId, sharksPoints, seasonRank, captainName: "Salah", note: null, tripleCaptainExtra: 0, benchBoostPoints: 0, ...extra,
});
const member = (weeks, extra = {}) => ({ managerName: "Ama Serwaa", teamName: "A-Tribe", memberCount: 31, seasonRank: 4, seasonPoints: 250, weeks, ...extra });

test("the member story says what the numbers say", () => {
  const story = writeMemberStory(
    member([week(1, 50, 20), week(2, 60, 15), week(3, 80, 12), week(4, 60, 6), week(5, 80, 4, { captainName: "Haaland" })]),
    false,
    [3, 5],
  );

  assert.equal(plain(story.opening), "A-Tribe are 4th of 31 with 250 points.");
  assert.deepEqual(story.lines.map((line) => line.figure), ["2", "+16", "80", "4th"]);
  assert.equal(story.lines[0].detail, "The latest was gameweek 5.");
  assert.equal(story.lines[1].detail, "From 20th to 4th in the last 4 gameweeks.");
  assert.equal(story.lines[2].detail, "80 points, with Haaland as captain.");
});

test("the bottom of the table is never a headline", () => {
  for (const seasonRank of [29, 30, 31]) {
    const { opening } = writeMemberStory(member([week(1, 50, seasonRank)], { seasonRank }), true, []);
    assert.equal(opening, "You have 250 points so far.");
  }
});

test("somebody without a counted week gets a kind line and no numbers", () => {
  const story = writeMemberStory(member([week(1, 0, null, { note: "joined-later" })]), true, []);
  assert.deepEqual(story, { opening: "You are just getting started.", lines: [] });
});

const entry = (entryId, managerName, sharksPoints, entrantRank) => ({
  entryId, managerName, teamName: `Team ${entryId}`, sharksPoints, entrantRank, isIn: entrantRank !== null, rank: entryId, note: null, hasLeft: false,
});
const story = { headline: `${markTeam("Team 1")} won the week.`, detail: `70 points, 10 ahead of ${markTeam("Team 2")}.` };

test("the WhatsApp text has the story, the winner and only this week's entries", () => {
  const text = makeWhatsAppText(
    { gameweekId: 7, hasEntries: true, isProvisional: false, winnerIsFinal: true, winners: [1], entries: [entry(1, "Ama", 70, 1), entry(2, "Kofi", 60, 2), entry(3, "Esi", 90, null)] },
    story,
  );
  assert.match(text, /\*Team 1 won the week\.\*\n70 points, 10 ahead of Team 2\./);
  assert.match(text, /🏆 \*Winner: Team 1 \(Ama\)\* \(70 pts\)/u);
  // The team, then the person in brackets.
  assert.match(text, /\n1\. Team 1 \(Ama\): 70\n2\. Team 2 \(Kofi\): 60\n/);
  assert.doesNotMatch(text, /Esi|Not final|[\u0000-\u0009]/);
});

test("without entries the WhatsApp text names no winner", () => {
  const text = makeWhatsAppText(
    { gameweekId: 7, hasEntries: false, isProvisional: false, winnerIsFinal: false, winners: [], entries: [entry(1, "Ama", 70, null)] },
    { headline: "Ama is climbing.", detail: "Up 3 places." },
  );
  assert.doesNotMatch(text, /winner|wins/i);
});
