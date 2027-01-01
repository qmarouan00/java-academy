"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny i18n (ADR 0005). Each feature/block keeps its strings next to it in a `messages.ts`:
 *
 *   export const messages = defineMessages({ fr: { title: "Avis" }, en: { title: "Reviews" } });
 *   const m = useMessages(messages);  →  m.title
 *
 * `defineMessages` makes the English dictionary a compile error if a key is missing or extra.
 * Values may be functions for interpolation: count: (n: number) => `${n} avis`.
 */
export type Locale = "fr" | "en";
export const LOCALES: Record<Locale, string> = { fr: "Français", en: "English" };
export const DEFAULT_LOCALE: Locale = "fr";
const STORAGE_KEY = "admin-locale";

export type Localized = Record<Locale, string>;

let current: Locale = DEFAULT_LOCALE;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "fr" || saved === "en") current = saved;
  } catch { /* storage unavailable */ }
  document.documentElement.lang = current;
}

/** Current locale outside React (formatters, labels). */
export function getLocale(): Locale {
  load();
  return current;
}

export function setLocale(next: Locale) {
  load();
  if (next === current) return;
  current = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  document.documentElement.lang = next;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}

/** The active locale; re-renders the component when it changes. Server render uses the default. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, getLocale, () => DEFAULT_LOCALE);
}

export function defineMessages<T extends Record<string, unknown>>(messages: { fr: T; en: { [K in keyof T]: T[K] } }) {
  return messages;
}

export function useMessages<T>(messages: { fr: T; en: T }): T {
  return messages[useLocale()];
}

/** Pick the right string of a Localized value (FeatureDef titles, label maps). */
export const tr = (value: Localized, locale: Locale) => value[locale];
