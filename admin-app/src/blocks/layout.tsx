import { cn } from "@/lib/utils";
import "./layout.css";

/** Vertical rhythm between the sections of a screen. */
export function Stack({ children, className, as: Tag = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "section" }) {
  return <Tag className={cn("stack", className)}>{children}</Tag>;
}

/** Responsive columns driven by the available width. `main-side` = 2/3 + 1/3. */
export function Columns({ layout, children, className, stretch }: {
  layout: "two" | "main-side" | "three";
  children: React.ReactNode;
  className?: string;
  /** Equal-height panels in a row (default: top-aligned). */
  stretch?: boolean;
}) {
  return <div className={cn("columns", `columns--${layout}`, stretch && "columns--stretch", className)}>{children}</div>;
}

/** Filter bar above a list: <search> element, controls, then a right-aligned summary. */
export function Toolbar({ children, summary, label = "Filtres" }: { children: React.ReactNode; summary?: React.ReactNode; label?: string }) {
  return (
    <search className="toolbar" aria-label={label}>
      {children}
      {summary ? <div className="toolbar__summary">{summary}</div> : null}
    </search>
  );
}
