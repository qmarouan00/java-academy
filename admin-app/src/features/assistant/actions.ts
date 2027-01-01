import { api } from "@/core/api";
import type { AssistantMessages } from "./messages";

/**
 * The assistant may end an answer with tags like [ACTION:block_email:a@b.c].
 * They are parsed here and only ever executed after an explicit confirmation in the UI.
 * The API enforces roles, so a moderator cannot run admin-only actions even if proposed.
 */
export type ProposedAction = { tag: string; kind: string; args: string[]; label: string; destructive: boolean; run: () => Promise<unknown> };

const TAG = /\[ACTION:([a-z_]+)(?::([^\]]*))?\]/g;

export function extractActions(text: string, t: AssistantMessages): { clean: string; actions: ProposedAction[] } {
  const actions: ProposedAction[] = [];
  const seen = new Set<string>();
  const clean = text.replace(TAG, (tag, kind: string, rest?: string) => {
    const a = build(tag, kind, rest ?? "", t);
    if (a && !seen.has(tag)) { seen.add(tag); actions.push(a); }
    return "";
  })
    // While streaming, a tag can be half received ("[ACT"): never show it.
    .replace(/\[(?:A(?:C(?:T(?:I(?:O(?:N(?::[^\]]*)?)?)?)?)?)?)?$/, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { clean, actions };
}

const on = (v: string | undefined) => v === "on";

function build(tag: string, kind: string, rest: string, t: AssistantMessages): ProposedAction | null {
  const args = kind === "set_banner" ? splitN(rest, 2) : rest ? rest.split(":") : [];
  const make = (label: string, destructive: boolean, run: () => Promise<unknown>): ProposedAction => ({ tag, kind, args, label, destructive, run });
  const [a, b] = args;
  switch (kind) {
    case "block_email": return a ? make(t.aBlockEmail(a), true, () => api.post("admin/block", { type: "email", value: a, reason: t.reasonEmail })) : null;
    case "block_ip": return a ? make(t.aBlockIp(a), true, () => api.post("admin/block", { type: "ip", value: a, reason: t.reasonIp })) : null;
    case "unblock_email": return a ? make(t.aUnblockEmail(a), false, () => api.post("admin/unblock", { type: "email", value: a })) : null;
    case "unblock_ip": return a ? make(t.aUnblockIp(a), false, () => api.post("admin/unblock", { type: "ip", value: a })) : null;
    case "disconnect_user": return a ? make(t.aDisconnect(a), false, () => api.post("admin/disconnect", { email: a })) : null;
    case "toggle_service": return a && b ? make(t.aService(a, on(b)), !on(b), () => api.post("admin/services", { service: a, enabled: on(b) })) : null;
    case "toggle_flag": return a && b ? make(t.aFlag(a, on(b)), false, () => api.post("admin/flags", { flag: a, enabled: on(b) })) : null;
    case "set_banner": return a && b ? make(t.aBanner(a, b), false, () => api.post("admin/platform", { banner: { enabled: true, level: a, text: b } })) : null;
    case "checkpoint_wal": return make(t.aWal, false, () => api.post("admin/maintenance", { action: "checkpoint_wal" }));
    case "power_off": return make(t.aPowerOff, true, () => api.post("admin/power", { online: false }));
    case "power_on": return make(t.aPowerOn, false, () => api.post("admin/power", { online: true }));
    case "restart": return make(t.aRestart, true, () => api.post("admin/restart"));
    default: return null; // unknown tags (and export_backup, which needs a download) are ignored, never guessed
  }
}

function splitN(s: string, n: number): string[] {
  const parts = s.split(":");
  if (parts.length <= n) return parts;
  return [...parts.slice(0, n - 1), parts.slice(n - 1).join(":")];
}
