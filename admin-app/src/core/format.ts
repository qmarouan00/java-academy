import { getLocale, type Locale } from "./i18n";

/** Number/date formatting in the active locale. Components re-render on locale change (they read messages). */
const INTL: Record<Locale, string> = { fr: "fr-FR", en: "en-GB" };
const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
function fmt<T extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, make: (tag: string) => T): T {
  const locale = getLocale();
  const k = `${locale}:${key}`;
  let f = cache.get(k) as T | undefined;
  if (!f) { f = make(INTL[locale]); cache.set(k, f); }
  return f;
}

export const fmtNumber = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) ? fmt("n", (t) => new Intl.NumberFormat(t)).format(n) : "–";

export function fmtDateTime(iso: string | null | undefined) {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? fmt("dt", (tag) => new Intl.DateTimeFormat(tag, { dateStyle: "medium", timeStyle: "short" })).format(t) : "–";
}

export function fmtDate(iso: string | null | undefined) {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? fmt("d", (tag) => new Intl.DateTimeFormat(tag, { dateStyle: "medium" })).format(t) : "–";
}

const UNITS: Record<Locale, { d: string; h: string; m: string; s: string }> = {
  fr: { d: "j", h: "h", m: "min", s: "s" },
  en: { d: "d", h: "h", m: "min", s: "s" },
};

export function fmtDuration(sec: number | null | undefined) {
  if (typeof sec !== "number" || !Number.isFinite(sec)) return "–";
  const u = UNITS[getLocale()];
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d) return `${d} ${u.d} ${h} ${u.h}`;
  if (h) return `${h} ${u.h} ${m} ${u.m}`;
  if (m) return `${m} ${u.m}`;
  return `${Math.floor(sec)} ${u.s}`;
}

const RELATIVE: Record<Locale, { now: string; ago: (v: string) => string; m: string; h: string; d: string }> = {
  fr: { now: "à l'instant", ago: (v) => `il y a ${v}`, m: "min", h: "h", d: "j" },
  en: { now: "just now", ago: (v) => `${v} ago`, m: "min", h: "h", d: "d" },
};

export function fmtRelative(iso: string | null | undefined, now = Date.now()) {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return "–";
  const r = RELATIVE[getLocale()];
  const s = Math.round((now - t) / 1000);
  if (s < 45) return r.now;
  if (s < 3600) return r.ago(`${Math.round(s / 60)} ${r.m}`);
  if (s < 86400) return r.ago(`${Math.round(s / 3600)} ${r.h}`);
  return r.ago(`${Math.round(s / 86400)} ${r.d}`);
}

export function fmtPct(n: number | null | undefined, digits = 1) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "–";
  return `${fmt(`p${digits}`, (t) => new Intl.NumberFormat(t, { minimumFractionDigits: digits, maximumFractionDigits: digits })).format(n)} %`;
}
