import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import "./status-badge.css";

export type Tone = "ok" | "warn" | "bad" | "info" | "neutral";

/** Small status pill. Color always comes with a text label, never color alone. */
export function StatusBadge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <Badge variant="secondary" className={cn("status-badge", `status-badge--${tone}`, className)}>{children}</Badge>;
}
