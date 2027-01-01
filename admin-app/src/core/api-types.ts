/** API response types shared by several features (verified against the running API). */
export type Review = {
  id: string; created_at: string; rating: number; course: string; category: string; module: string;
  email: string; author: string; user_type: string; ip_hash: string; message: string; page_url: string;
  blockedEmail: boolean; blockedIp: boolean;
};
export type ReviewsResponse = { ok: boolean; count: number; reviews: Review[] };

export type AuditEntry = { id: number; ts: string; action: string; target: string; source: string; reason: string; before: unknown; after: unknown; ipHash: string };
export type AuditResponse = { ok: boolean; count: number; entries: AuditEntry[] };

export type Alert = { id: string; severity: string; title: string; detail: string; targetTab?: string; metric?: string };
export type AlertsConfig = {
  enabled: boolean; webhookUrl: string; hasWebhook: boolean; cooldownMin: number;
  thresholds: { errorRate5xxPct: number; ramPct: number; mysqlFailPct: number; failedOtp24h: number; storageMb: number };
};
export type AlertsResponse = { ok: boolean; count: number; alerts: Alert[]; config: AlertsConfig };

/* ---- analytics & traffic (GET /admin/analytics, /admin/traffic; both accept from,to,country,page,userType) ---- */
export type Granularity = "hour" | "day" | "month";
export type AnalyticsPoint = { key: string; label: string; count: number; visitors: number };
export type StatusCounts = Record<"2xx" | "3xx" | "4xx" | "5xx", number>;
export type Analytics = {
  ok: boolean;
  granularity: Granularity;
  series: AnalyticsPoint[];
  visitors: { liveActive: number; pageviews: number; uniqueVisitors: number; allTimeUniqueVisitors: number; allTimePageviews: number };
  traffic: { totalRequests: number; byStatus: StatusCounts; byRoute: Record<string, number>; byPage: Record<string, number> };
  geo: {
    countries: { countryCode: string; country: string; requests: number; visitors: number }[];
    cities: { countryCode: string; country: string; region: string; city: string; requests: number; visitors: number }[];
  };
  facets: { countries: { countryCode: string; country: string }[]; routes: string[]; pages: string[] };
};

export type RecentRequest = {
  ts: string; method: string; path: string; routeBucket: string; page: string; status: number; ms: number;
  ipHash: string; userType: string; email: string; countryCode: string; country: string; city: string;
};
export type IpTag = { accounts: number; emails: string[]; days: number; passages: number; requests: number };
export type Traffic = {
  ok: boolean; totalRequests: number; byStatus: StatusCounts; byRoute: Record<string, number>;
  recent: RecentRequest[]; ipTags: Record<string, IpTag>; ipLabels: Record<string, string>;
};

/* ---- overview & live presence (GET /admin/overview) ---- */
export type LiveUser = {
  visitorHash: string; ipHash: string; email: string; userType: string; page: string;
  countryCode: string; country: string; city: string; lastSeenAt: string; idleSec: number; sessionSec: number;
  visitCount: number; returning: boolean; ipLabel: string; sharedIp: boolean;
};
export type Live = {
  windowSec: number; activeUsers: number; activeUsersTotal: number; byPage: Record<string, number>;
  byCountry: { countryCode: string; country: string; count: number }[]; users: LiveUser[];
};
export type Overview = {
  ok: boolean;
  server: {
    online: boolean; power: { online: boolean; message: string; updatedAt: string | null }; uptimeSec: number; memoryMb: number;
    java: { ok: boolean; version: string; error: string | null }; lsp: { available: boolean; activeSessions: number; maxSessions: number }; sql: { engine: string };
  };
  live: Live;
  reviews: { total: number; avgRating: number; distribution: Record<"1" | "2" | "3" | "4" | "5", number> };
  users: { total: number; verified: number; guests: number };
  blocked: { emails: number; ips: number };
};
