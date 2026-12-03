import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  useMultiFileAuthState,
  type WAMessage,
  type WASocket,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import { createRequire } from "node:module";

import { chatMatches, parseAllowlist, type Allowlist } from "./allowlist.js";
import { classifyMessage } from "./messageContent.js";
import { ingestNoteText } from "../services/notesIngestionService.js";
import { transcribeAudio } from "../services/transcriptionService.js";
import { logEvent } from "../utils/log.js";

const require = createRequire(import.meta.url);
const qrcode = require("qrcode-terminal") as {
  generate: (input: string, options?: { small?: boolean }) => void;
};

const ERROR_NOTICE = "No pude registrar esa nota.";
const DEFAULT_REGISTERED_MESSAGE = "Registered ✅";
const RECONNECT_DELAY_MS = 3000;

type WaLogger = {
  level: string;
  child(obj: Record<string, unknown>): WaLogger;
  trace(obj: unknown, msg?: string): void;
  debug(obj: unknown, msg?: string): void;
  info(obj: unknown, msg?: string): void;
  warn(obj: unknown, msg?: string): void;
  error(obj: unknown, msg?: string): void;
};

const waLogger: WaLogger = {
  level: "warn",
  child() {
    return waLogger;
  },
  trace() {},
  debug() {},
  info() {},
  warn(_obj: unknown, msg?: string) {
    logEvent({ level: "warn", msg: msg ?? "baileys" });
  },
  error(_obj: unknown, msg?: string) {
    logEvent({ level: "error", msg: msg ?? "baileys" });
  },
};

let generation = 0;
let startPromise: Promise<void> | undefined;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
const outboundIds = new Set<string>();
const seenUntil = new Map<string, number>();

function positiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

function timestampSeconds(value: unknown): number | undefined {
  let n: number | undefined;
  if (typeof value === "number" && Number.isFinite(value)) n = value;
  else if (typeof value === "bigint") n = Number(value);
  else if (typeof value === "object" && value !== null) n = Number(String(value));
  if (n === undefined || !Number.isFinite(n)) return undefined;
  if (n > 1_000_000_000_000) return Math.floor(n / 1000);
  return n;
}

function isRecent(message: WAMessage): boolean {
  const ts = timestampSeconds(message.messageTimestamp);
  if (ts === undefined) return false;
  const age = Math.floor(Date.now() / 1000) - ts;
  return age <= positiveInt("WA_MAX_MESSAGE_AGE_SEC", 120);
}

function seenRecently(id: string): boolean {
  const now = Date.now();
  const ttlMs = positiveInt("WA_DEDUP_TTL_SEC", 600) * 1000;
  for (const [key, until] of seenUntil) {
    if (until <= now) seenUntil.delete(key);
  }
  const until = seenUntil.get(id);
  if (until !== undefined && until > now) return true;
  seenUntil.set(id, now + ttlMs);
  return false;
}

function scheduleReconnect(): void {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = undefined;
    void openSocket().catch((err: unknown) => {
      logEvent({
        level: "error",
        msg: "whatsapp reconnect failed",
        reason: err instanceof Error ? err.message : "unknown",
      });
      scheduleReconnect();
    });
  }, RECONNECT_DELAY_MS);
}

function registeredMessage(): string {
  const raw = process.env.WA_REGISTERED_MESSAGE;
  if (raw === undefined) return DEFAULT_REGISTERED_MESSAGE;
  return raw.trim();
}

async function sendChatText(sock: WASocket, jid: string, text: string, failureMsg: string): Promise<void> {
  try {
    const sent = await sock.sendMessage(jid, { text });
    const sentId = sent?.key.id;
    if (sentId) outboundIds.add(sentId);
  } catch (err: unknown) {
    logEvent({
      level: "error",
      msg: failureMsg,
      chatId: jid,
      reason: err instanceof Error ? err.message : "unknown",
    });
  }
}

async function sendNotice(sock: WASocket, jid: string): Promise<void> {
  if (process.env.WA_NOTIFY_ERRORS !== "true") return;
  await sendChatText(sock, jid, ERROR_NOTICE, "error notice failed");
}

async function sendRegistered(sock: WASocket, jid: string): Promise<void> {
  const text = registeredMessage();
  if (!text) return;
  await sendChatText(sock, jid, text, "registered notice failed");
}

async function handleMessage(sock: WASocket, message: WAMessage, allowlist: Allowlist): Promise<void> {
  const id = message.key.id;
  const remoteJid = message.key.remoteJid;
  if (!id || !remoteJid) return;
  if (message.key.fromMe !== true) return;
  if (outboundIds.has(id)) return;

  const allowed = chatMatches(allowlist, remoteJid, message.key.remoteJidAlt);
  if (!allowed) {
    if (isRecent(message) && !seenRecently(id)) {
      logEvent({
        level: "info",
        msg: allowlist.ids.size === 0 ? "chat id from your message" : "skipped chat outside allowlist",
        chatId: remoteJid,
        messageId: id,
      });
    }
    return;
  }

  if (!isRecent(message)) return;
  if (seenRecently(id)) return;

  const classified = classifyMessage(message.message);
  if (classified.kind === "ignore") return;

  const timestamp = new Date((timestampSeconds(message.messageTimestamp) ?? Math.floor(Date.now() / 1000)) * 1000);

  if (classified.kind === "text") {
    if (classified.text === ERROR_NOTICE || classified.text === registeredMessage()) return;
    const result = await ingestNoteText({
      source: "text",
      text: classified.text,
      chatId: remoteJid,
      messageId: id,
      timestamp,
    });
    if (!result.ok) await sendNotice(sock, remoteJid);
    else await sendRegistered(sock, remoteJid);
    return;
  }

  let audio: Buffer;
  try {
    audio = await downloadMediaMessage(
      message,
      "buffer",
      {},
      { logger: waLogger, reuploadRequest: sock.updateMediaMessage },
    );
  } catch (err: unknown) {
    logEvent({
      level: "error",
      msg: "audio download failed",
      chatId: remoteJid,
      messageId: id,
      source: "audio",
      reason: err instanceof Error ? err.message : "unknown",
    });
    await sendNotice(sock, remoteJid);
    return;
  }

  const transcribed = await transcribeAudio(audio, classified.mimetype);
  if (!transcribed.ok) {
    logEvent({
      level: "error",
      msg: "transcription failed",
      chatId: remoteJid,
      messageId: id,
      source: "audio",
      reason: transcribed.reason,
    });
    await sendNotice(sock, remoteJid);
    return;
  }

  const result = await ingestNoteText({
    source: "audio",
    text: transcribed.text,
    chatId: remoteJid,
    messageId: id,
    timestamp,
  });
  if (!result.ok) await sendNotice(sock, remoteJid);
  else await sendRegistered(sock, remoteJid);
}

async function openSocket(): Promise<void> {
  const gen = ++generation;
  const authDir = process.env.WA_AUTH_DIR?.trim() || "wa_auth";
  const allowlist = parseAllowlist(process.env.WA_NOTES_CHAT_JIDS);
  for (const entry of allowlist.skipped) {
    logEvent({ level: "warn", msg: "ignored chat allowlist entry", entry });
  }

  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const sock = makeWASocket({
    auth: state,
    logger: waLogger,
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", (update) => {
    if (gen !== generation) return;
    const { connection, lastDisconnect, qr } = update;
    if (qr) qrcode.generate(qr, { small: true });
    if (connection === "close") {
      const error = lastDisconnect?.error as Boom | undefined;
      const status = error?.output?.statusCode;
      const loggedOut = status === DisconnectReason.loggedOut;
    
      logEvent({
        level: "warn",
        msg: loggedOut ? "whatsapp logged out" : "whatsapp connection closed",
        status: status ?? null,
        error: error?.message ?? null,
        data: JSON.stringify(error?.output?.payload ?? {}),
        stack: error?.stack ?? null,
      });
    
      if (!loggedOut) scheduleReconnect();
      return;
    }
    if (connection === "open") {
      logEvent({ level: "info", msg: "whatsapp connection open" });
    }
  });

  sock.ev.on("messages.upsert", (event) => {
    if (event.type !== "notify") return;
    for (const message of event.messages) {
      void handleMessage(sock, message, allowlist).catch((err: unknown) => {
        logEvent({
          level: "error",
          msg: "whatsapp handler failed",
          reason: err instanceof Error ? err.message : "unknown",
        });
      });
    }
  });
}

export function startWhatsAppSession(): Promise<void> {
  if (!startPromise) {
    startPromise = openSocket().catch((err: unknown) => {
      startPromise = undefined;
      throw err;
    });
  }
  return startPromise;
}
