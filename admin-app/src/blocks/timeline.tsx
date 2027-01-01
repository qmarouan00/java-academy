import type { LucideIcon } from "lucide-react";
import { fmtDateTime } from "@/core/format";
import { cn } from "@/lib/utils";
import "./timeline.css";

export type TimelineItem = { id: string; ts: string; icon: LucideIcon; title: React.ReactNode; detail?: React.ReactNode; tone?: "ok" | "warn" | "bad" };

/** Vertical, newest-first list of dated events (user activity, incidents…). */
export function Timeline({ items, label }: { items: TimelineItem[]; label: string }) {
  const sorted = [...items].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
  return (
    <ol className="timeline" aria-label={label}>
      {sorted.map((i) => (
        <li key={i.id} className="timeline__item">
          <span className={cn("timeline__dot", i.tone && `timeline__dot--${i.tone}`)} aria-hidden><i.icon className="timeline__icon" /></span>
          <div className="timeline__title">{i.title}</div>
          <div className="timeline__meta"><time dateTime={i.ts}>{fmtDateTime(i.ts)}</time>{i.detail ? <> · {i.detail}</> : null}</div>
        </li>
      ))}
    </ol>
  );
}
