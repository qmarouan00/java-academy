import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "./animated-number";
import "./stat-card.css";

/** Row of stat cards that fills the width with as many equal columns as fit. */
export function StatGrid({ children, label }: { children: React.ReactNode; label?: string }) {
  return <ul className="stat-grid" aria-label={label}>{children}</ul>;
}

/**
 * A number, its label and (optionally) what it compares to. Numbers tween when they change.
 * Pass `href` to make the whole card a link to the detailed screen.
 */
export function StatCard({ label, value, format, hint, tone, icon: Icon, href }: {
  label: string;
  value: number | string;
  format?: (n: number) => string;
  hint?: React.ReactNode;
  tone?: "ok" | "warn" | "bad";
  icon?: LucideIcon;
  href?: string;
}) {
  const card = (
    <Card size="sm" className="stat-card__card">
      <CardContent className="stat-card__body">
        <div className="stat-card__label"><span>{label}</span>{Icon ? <Icon className="stat-card__icon" aria-hidden /> : null}</div>
        <div className={cn("stat-card__value", tone && `stat-card__value--${tone}`)}>
          {typeof value === "number" ? <AnimatedNumber value={value} format={format} /> : value}
        </div>
        {hint ? <div className="stat-card__hint">{hint}</div> : null}
      </CardContent>
    </Card>
  );
  return <li className="stat-card">{href ? <Link href={href} className="stat-card--link">{card}</Link> : card}</li>;
}
