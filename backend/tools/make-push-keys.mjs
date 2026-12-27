// Makes the two keys for notifications. It never shows them on the screen.
//
//   node backend/tools/make-push-keys.mjs local   puts new keys in the user secrets of this computer
//   node backend/tools/make-push-keys.mjs live    copies new keys to the clipboard, one after the other, for Azure
//
// Make the live keys only once. With new keys every phone has to say yes again.
import { generateKeyPairSync } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const where = process.argv[2];

if (where !== "local" && where !== "live") {
  console.log("Say where the keys are for: local or live.");
  process.exit(1);
}

// The public key is one byte 4, then x and y. The private key is d.
const { x, y, d } = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });
const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(x, "base64url"), Buffer.from(y, "base64url")]).toString("base64url");

// Gives the text to another program without showing it. Stops when that fails.
function give(text, program, args) {
  const { status, error } = spawnSync(program, args, { input: text, stdio: ["pipe", "ignore", "ignore"] });

  if (error || status !== 0) {
    console.log(`That did not work: ${program} gave an error. No keys were shown.`);
    process.exit(1);
  }
}

if (where === "local") {
  const api = fileURLToPath(new URL("../src/SharksProMax.API", import.meta.url));
  const secrets = JSON.stringify({ "Notifications:PublicKey": publicKey, "Notifications:PrivateKey": d });
  give(secrets, "dotnet", ["user-secrets", "set", "--project", api]);
  console.log("Done. The new keys are in the user secrets of this computer.");
} else {
  const copy = (text) => process.platform === "win32" ? give(text, "clip", []) : give(text, "pbcopy", []);
  const ask = createInterface({ input: process.stdin, output: process.stdout });

  copy(publicKey);
  await ask.question("Paste into Notifications__PublicKey on Azure. Then press Enter here. ");
  copy(d);
  await ask.question("Paste into Notifications__PrivateKey on Azure. Then press Enter here. ");
  copy(" ");
  ask.close();
  console.log("Done. The clipboard is empty again. Save the settings on Azure.");
}
