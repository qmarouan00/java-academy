import { cn } from "@/lib/utils";
import "./row-list.css";

/** A list of label → value rows (ul/li). */
export function RowList({ children, empty, label }: { children?: React.ReactNode; empty?: string; label?: string }) {
  const hasRows = Array.isArray(children) ? children.length > 0 : !!children;
  if (!hasRows && empty) return <p className="row-list__empty">{empty}</p>;
  return <ul className="row-list" aria-label={label}>{children}</ul>;
}

export function Row({ label, children, muted, strong, className }: {
  label: React.ReactNode;
  children?: React.ReactNode;
  /** Muted label (key/value style). */
  muted?: boolean;
  /** Full-contrast value. */
  strong?: boolean;
  className?: string;
}) {
  return (
    <li className={cn("row-list__row", className)}>
      <span className={cn("row-list__label", muted && "row-list__label--muted")}>{label}</span>
      {children !== undefined ? <span className={cn("row-list__value", strong && "row-list__value--strong")}>{children}</span> : null}
    </li>
  );
}

/** Ranked horizontal bars (pages, ratings, countries…). Bars animate to their new width. */
export function RankedBars({ items, format = (n: number) => String(n), label }: {
  items: { key: string; label: React.ReactNode; value: number; hint?: string }[];
  format?: (n: number) => string;
  label?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="ranked-bars" aria-label={label}>
      {items.map((i) => (
        <li key={i.key} className="ranked-bars__item">
          <div className="ranked-bars__head"><span>{i.label}</span><span className="ranked-bars__value">{format(i.value)}{i.hint ? ` · ${i.hint}` : ""}</span></div>
          <div className="ranked-bars__track" aria-hidden><div className="ranked-bars__fill" style={{ width: `${(i.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
