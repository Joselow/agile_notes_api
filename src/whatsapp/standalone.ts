import "dotenv/config";

import { startWhatsAppSession } from "./session.js";
import { logEvent } from "../utils/log.js";

void startWhatsAppSession().catch((err: unknown) => {
  logEvent({
    level: "error",
    msg: "whatsapp session failed to start",
    reason: err instanceof Error ? err.message : "unknown",
  });
  process.exitCode = 1;
});
