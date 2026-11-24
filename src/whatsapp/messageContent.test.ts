import assert from "node:assert/strict";
import test from "node:test";

import { classifyMessage } from "./messageContent.js";

test("reads plain text and extended text", () => {
  assert.deepEqual(classifyMessage({ conversation: "hola" }), { kind: "text", text: "hola" });
  assert.deepEqual(classifyMessage({ extendedTextMessage: { text: "T: comprar leche" } }), {
    kind: "text",
    text: "T: comprar leche",
  });
});

test("unwraps one ephemeral message", () => {
  assert.deepEqual(
    classifyMessage({ ephemeralMessage: { message: { conversation: "dentro" } } }),
    { kind: "text", text: "dentro" },
  );
});

test("classifies a push-to-talk audio and ignores an image", () => {
  assert.deepEqual(
    classifyMessage({ audioMessage: { ptt: true, mimetype: "audio/ogg; codecs=opus" } }),
    { kind: "audio", mimetype: "audio/ogg; codecs=opus" },
  );
  assert.deepEqual(classifyMessage({ imageMessage: { mimetype: "image/jpeg" } }), { kind: "ignore" });
});
