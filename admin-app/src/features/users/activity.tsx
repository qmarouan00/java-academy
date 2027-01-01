"use client";

import { LogIn, MessageSquareText, MousePointerClick } from "lucide-react";
import { LoadingBlock, ErrorState } from "@/blocks/states";
import { Timeline, type TimelineItem } from "@/blocks/timeline";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import type { UserActivity } from "./types";

/** The user's recent requests, logins and reviews as one timeline (GET /admin/user-activity). */
export function UserActivityTimeline({ email }: { email: string }) {
  const m = useMessages(messages);
  const L = useLabels();
  const { data, error, loading, refresh } = useApi<UserActivity>(`admin/user-activity?email=${encodeURIComponent(email)}&limit=60`);
  if (loading) return <LoadingBlock rows={3} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.activityUnavailable} onRetry={refresh} />;
  const items: TimelineItem[] = [
    ...data.reviews.map((r) => ({ id: `r-${r.id}`, ts: r.created_at, icon: MessageSquareText, title: m.reviewItem(r.rating), detail: r.message.slice(0, 80) })),
    ...data.auth.map((a, i) => ({ id: `a-${i}-${a.ts}`, ts: a.ts, icon: LogIn, title: L.authEvents[a.event] ?? a.event, tone: a.ok ? ("ok" as const) : ("bad" as const), detail: a.reason || undefined })),
    ...data.traffic.map((t, i) => ({ id: `t-${i}-${t.ts}`, ts: t.ts, icon: MousePointerClick, title: `${t.method} ${t.path}`, tone: t.status >= 500 ? ("bad" as const) : t.status >= 400 ? ("warn" as const) : undefined, detail: `${t.status} · ${t.ms} ms${t.city ? ` · ${t.city}` : ""}` })),
  ];
  if (!items.length) return <p className="row-list__empty">{m.noActivity}</p>;
  return <Timeline label={m.activityLabel} items={items.slice(0, 80)} />;
}
