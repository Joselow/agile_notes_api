export type ClassifiedMessage =
  | { kind: "text"; text: string }
  | { kind: "audio"; mimetype: string }
  | { kind: "ignore" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function innerMessage(wrapper: unknown): Record<string, unknown> | undefined {
  if (!isRecord(wrapper) || !isRecord(wrapper.message)) return undefined;
  return wrapper.message;
}

function unwrapOnce(message: Record<string, unknown>): Record<string, unknown> {
  return (
    innerMessage(message.ephemeralMessage) ??
    innerMessage(message.viewOnceMessage) ??
    innerMessage(message.viewOnceMessageV2) ??
    message
  );
}

export function classifyMessage(message: unknown): ClassifiedMessage {
  if (!isRecord(message)) return { kind: "ignore" };
  const inner = unwrapOnce(message);

  if (isRecord(inner.audioMessage)) {
    const mime = inner.audioMessage.mimetype;
    const mimetype = typeof mime === "string" && mime.trim() ? mime : "audio/ogg";
    return { kind: "audio", mimetype };
  }

  if (typeof inner.conversation === "string") {
    return { kind: "text", text: inner.conversation };
  }

  if (isRecord(inner.extendedTextMessage) && typeof inner.extendedTextMessage.text === "string") {
    return { kind: "text", text: inner.extendedTextMessage.text };
  }

  return { kind: "ignore" };
}
