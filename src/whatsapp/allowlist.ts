export type Allowlist = {
  ids: Set<string>;
  skipped: string[];
};

export function normalizeChatEntry(entry: string): string | null {
  const trimmed = entry.trim();

  if (!trimmed) return null;

  if (trimmed.endsWith("@g.us")) return trimmed;
  if (trimmed.endsWith("@s.whatsapp.net")) return trimmed;
  if (trimmed.endsWith("@lid")) return trimmed;

  const compact = trimmed.replace(/[\s-]/g, "");
  const digits = compact.startsWith("+") ? compact.slice(1) : compact;

  if (!/^\d+$/.test(digits)) return null;

  return `${digits}@s.whatsapp.net`;
}

export function parseAllowlist(raw: string | undefined): Allowlist {
  const ids = new Set<string>();
  const skipped: string[] = [];
  if (!raw?.trim()) return { ids, skipped };

  for (const part of raw.split(",")) {
    if (!part.trim()) continue;
    const normalized = normalizeChatEntry(part);
    if (!normalized) {
      skipped.push(part.trim());
      continue;
    }
    ids.add(normalized);
  }

  return { ids, skipped };
}

export function chatMatches(
  allowlist: Allowlist,
  remoteJid: string | null | undefined,
  remoteJidAlt: string | null | undefined,
): boolean {
  if (allowlist.ids.size === 0) return false;
  if (remoteJid && allowlist.ids.has(remoteJid)) return true;
  if (remoteJidAlt && allowlist.ids.has(remoteJidAlt)) return true;
  return false;
}
