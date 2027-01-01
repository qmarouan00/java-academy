"use client";

import { useEffect, useState } from "react";
import type { Role } from "./feature";

export type SessionUser = { username: string; role: Role; permissions?: string[] };
export type SessionInfo = { authenticated: boolean; user?: SessionUser; targets: { id: string; label: string }[]; target: string };

let pending: Promise<SessionInfo> | null = null;

/** One shared request for the whole shell (sidebar, warm-up, palette). */
export function loadSession(force = false): Promise<SessionInfo> {
  if (!pending || force) {
    pending = fetch("/api/session", { cache: "no-store" })
      .then((r) => r.json() as Promise<SessionInfo>)
      .catch(() => ({ authenticated: false, targets: [], target: "" }));
  }
  return pending;
}

export function resetSession() {
  pending = null;
}

export function useSession() {
  const [info, setInfo] = useState<SessionInfo | null>(null);
  useEffect(() => {
    let alive = true;
    void loadSession().then((d) => alive && setInfo(d));
    return () => { alive = false; };
  }, []);
  return info;
}

/** Features visible to this session (no `permission` means everyone signed in). */
export function canSee(permission: string | undefined, info: SessionInfo | null) {
  return !permission || !info?.user?.permissions || info.user.permissions.includes(permission);
}
