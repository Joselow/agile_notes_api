import { registerExternalNote } from "./registerExternalNote.js";
import { logEvent } from "../utils/log.js";

export type NoteIngestionSource = "text" | "audio";

export type NoteIngestionInput = {
  source: NoteIngestionSource;
  text: string;
  chatId: string;
  messageId: string;
  timestamp: Date;
};

export async function ingestNoteText(
  input: NoteIngestionInput,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    await registerExternalNote({
      type: "text",
      content: input.text,
      origin: "whatsapp",
    });
    logEvent({
      level: "info",
      msg: "note registered",
      source: input.source,
      chatId: input.chatId,
      messageId: input.messageId,
      textLength: input.text.length,
      timestamp: input.timestamp.toISOString(),
    });
    return { ok: true };
  } catch (err: unknown) {
    const reason = err instanceof Error ? err.message : "note registration failed";
    logEvent({
      level: "error",
      msg: "note registration failed",
      source: input.source,
      chatId: input.chatId,
      messageId: input.messageId,
      textLength: input.text.length,
      reason,
    });
    return { ok: false, reason };
  }
}
