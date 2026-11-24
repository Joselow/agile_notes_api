import assert from "node:assert/strict";
import test from "node:test";

import { chatMatches, parseAllowlist } from "./allowlist.js";

test("parses a group id, a phone with separators, and a user id", () => {
  const allowlist = parseAllowlist(
    "120363000@g.us, +57 300-123-4567, 573009998877@s.whatsapp.net, not-a-chat",
  );

  assert.equal(allowlist.ids.has("120363000@g.us"), true);
  assert.equal(allowlist.ids.has("573001234567@s.whatsapp.net"), true);
  assert.equal(allowlist.ids.has("573009998877@s.whatsapp.net"), true);
  assert.equal(allowlist.ids.has("not-a-chat"), false);
  assert.deepEqual(allowlist.skipped, ["not-a-chat"]);
});

test("a phone keeps the digits that were written and does not add a country code", () => {
  const allowlist = parseAllowlist("3001234567");
  assert.equal(allowlist.ids.has("3001234567@s.whatsapp.net"), true);
  assert.equal(allowlist.ids.has("573001234567@s.whatsapp.net"), false);
});

test("empty allowlist matches nothing", () => {
  const allowlist = parseAllowlist("  ");
  assert.equal(allowlist.ids.size, 0);
  assert.equal(chatMatches(allowlist, "120363000@g.us", undefined), false);
});

test("matches remoteJid or remoteJidAlt", () => {
  const allowlist = parseAllowlist("120363000@g.us");
  assert.equal(chatMatches(allowlist, "999@lid", "120363000@g.us"), true);
  assert.equal(chatMatches(allowlist, "120363000@g.us", undefined), true);
  assert.equal(chatMatches(allowlist, "other@g.us", "other-alt@g.us"), false);
});
