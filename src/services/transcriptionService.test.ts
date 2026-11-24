import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_AUDIO_BYTES,
  TRANSCRIPTION_PROMPT,
  buildTranscriptionFields,
  transcribeAudio,
  transcriptionFormEntries,
} from "./transcriptionService.js";

const env = {
  STT_BASE_URL: "https://stt.example/v1",
  STT_API_KEY: "test-key",
  STT_MODEL: "whisper-large-v3-turbo",
} as NodeJS.ProcessEnv;

test("transcription request omits language and sets whisper fields", () => {
  const built = buildTranscriptionFields(env, "audio/ogg; codecs=opus");
  assert.equal(built.ok, true);
  if (!built.ok) return;

  assert.equal("language" in built.fields, false);
  assert.equal(built.fields.prompt, TRANSCRIPTION_PROMPT);
  assert.equal(built.fields.model, "whisper-large-v3-turbo");
  assert.equal(built.fields.temperature, "0");
  assert.equal(built.fields.responseFormat, "json");
  assert.equal(built.fields.mediaType, "audio/ogg");

  const names = transcriptionFormEntries(built.fields).map(([name]) => name);
  assert.equal(names.includes("language"), false);
  assert.deepEqual(names, ["model", "temperature", "response_format", "prompt"]);
});

test("audio over 25 MB fails without calling fetch", async () => {
  let called = false;
  const fetchImpl: typeof fetch = async () => {
    called = true;
    return new Response("nope", { status: 500 });
  };

  const bytes = Buffer.alloc(MAX_AUDIO_BYTES + 1);
  const result = await transcribeAudio(bytes, "audio/ogg", fetchImpl, env);

  assert.equal(called, false);
  assert.deepEqual(result, { ok: false, reason: "audio exceeds 25 MB" });
});
