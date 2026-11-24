export const TRANSCRIPTION_PROMPT =
  "Notas personales en español e inglés. Prefijos al inicio: IM:, T:, F:, E:, A:. Personal notes in Spanish and English.";

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

const DEFAULT_MODEL = "whisper-large-v3-turbo";
const DEFAULT_TIMEOUT_MS = 60_000;

export type TranscriptionFields = {
  url: string;
  model: string;
  temperature: "0";
  responseFormat: "json";
  prompt: string;
  mediaType: "audio/ogg";
  filename: "note.ogg";
};

export type TranscriptionResult = { ok: true; text: string } | { ok: false; reason: string };

export function oggMediaType(mediaType: string): "audio/ogg" | undefined {
  const base = mediaType.split(";")[0]?.trim().toLowerCase();
  if (base === "audio/ogg") return "audio/ogg";
  return undefined;
}

export function buildTranscriptionFields(
  env: NodeJS.ProcessEnv,
  mediaType: string,
): { ok: true; fields: TranscriptionFields } | { ok: false; reason: string } {
  const audioType = oggMediaType(mediaType);
  if (!audioType) {
    return { ok: false, reason: "only audio/ogg is supported" };
  }

  const baseUrl = env.STT_BASE_URL?.trim();
  const apiKey = env.STT_API_KEY?.trim();
  if (!baseUrl || !apiKey) {
    return { ok: false, reason: "transcription is not configured" };
  }

  const model = env.STT_MODEL?.trim() || DEFAULT_MODEL;

  return {
    ok: true,
    fields: {
      url: transcriptionUrl(baseUrl),
      model,
      temperature: "0",
      responseFormat: "json",
      prompt: TRANSCRIPTION_PROMPT,
      mediaType: audioType,
      filename: "note.ogg",
    },
  };
}

export function transcriptionFormEntries(fields: TranscriptionFields): Array<[string, string]> {
  return [
    ["model", fields.model],
    ["temperature", fields.temperature],
    ["response_format", fields.responseFormat],
    ["prompt", fields.prompt],
  ];
}

function transcriptionUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/$/, "");
  if (trimmed.endsWith("/audio/transcriptions")) return trimmed;
  return `${trimmed}/audio/transcriptions`;
}

async function providerErrorDetail(response: Response): Promise<string> {
  try {
    const raw = (await response.text()).replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]");
    const compact = raw.replace(/\s+/g, " ").trim();
    return compact.slice(0, 240);
  } catch {
    return "";
  }
}

function timeoutMs(env: NodeJS.ProcessEnv): number {
  const raw = Number(env.STT_TIMEOUT_MS);
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_TIMEOUT_MS;
  return raw;
}

export async function transcribeAudio(
  bytes: Buffer,
  mediaType: string,
  fetchImpl: typeof fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
): Promise<TranscriptionResult> {
  if (bytes.byteLength > MAX_AUDIO_BYTES) {
    return { ok: false, reason: "audio exceeds 25 MB" };
  }

  const built = buildTranscriptionFields(env, mediaType);
  if (!built.ok) return built;

  const apiKey = env.STT_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: "transcription is not configured" };
  }

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)], { type: built.fields.mediaType }), built.fields.filename);
  for (const [name, value] of transcriptionFormEntries(built.fields)) {
    form.append(name, value);
  }

  try {
    const response = await fetchImpl(built.fields.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(timeoutMs(env)),
    });
    if (!response.ok) {
      const detail = await providerErrorDetail(response);
      return {
        ok: false,
        reason: detail
          ? `transcription failed with status ${response.status}: ${detail}`
          : `transcription failed with status ${response.status}`,
      };
    }
    const body = (await response.json()) as { text?: unknown };
    if (typeof body.text !== "string" || body.text.trim() === "") {
      return { ok: false, reason: "transcription returned empty text" };
    }
    return { ok: true, text: body.text.trim() };
  } catch (err: unknown) {
    const name = err instanceof Error ? err.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      return { ok: false, reason: "transcription timed out" };
    }
    return { ok: false, reason: "transcription request failed" };
  }
}
