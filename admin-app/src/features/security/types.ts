/** GET /admin/security?from&to (verified). Per-IP data comes from /admin/traffic (ipTags, ipLabels) in core/api-types. */
export type SuspiciousIp = { ipHash: string; countryCode: string; hits: number; events: string[]; lastSeen: string | null };
export type AuthEvent = { ts: string; event: string; email: string; ok: boolean; status: number; reason: string; ipHash: string; countryCode: string };
export type Security = {
  ok: boolean;
  counts: Record<string, { total: number; failed: number }>;
  failedOtp: number; rateLimited: number; blockedHits: number;
  suspiciousIps: SuspiciousIp[];
  recent: AuthEvent[];
};

/** GET /admin/ip-labels (verified): the authoritative list of IP labels. */
export type IpLabelsResponse = { ok: boolean; count: number; labels: { ipHash: string; label: string; updatedAt: string | null }[] };
