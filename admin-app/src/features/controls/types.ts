/** GET /api/admin/config and /server-report (verified against the running API). */
export type Flag = { id: string; name: string; page: string; desc: string; enabled: boolean };
export type Limits = { runRateLimit: number; runWindowMin: number; aiRateLimit: number; aiWindowMin: number; sqlRateLimit: number; aiDailyServerCap: number };
export type Banner = { enabled: boolean; level: "info" | "warn" | "danger" | string; text: string; linkUrl: string; linkLabel: string };
export type Appearance = { defaultPalette: string; defaultMonoFont: string; defaultRadius: string; enforceGlobal: boolean };
export type CatalogEntry = { id: string; title: string; subtitle: string; status: string; defaultStatus: string; effectiveStatus: string; overridden: boolean };
export type Config = { ok: boolean; flags: Flag[]; limits: Limits; todayServerAiCalls: number; platform: { banner: Banner; appearance: Appearance }; catalog: CatalogEntry[] };
export type Service = { id: string; name: string; route: string; desc: string; enabled: boolean };
export type Report = { ok: boolean; power: { online: boolean; message: string }; services: Service[] };
