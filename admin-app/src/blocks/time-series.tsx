"use client";

import { useId, useSyncExternalStore } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import "./time-series.css";

export type Series = { key: string; label: string; color: string };

const ANIMATION_MS = 450;

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** true when the user asked for reduced motion (server render: animations off). */
export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
}

/**
 * Time series chart. When `data` changes (new range, new granularity) the shapes morph to the new values.
 * kind="area" for trends, kind="bar" for counts per bucket.
 */
export function TimeSeries<T extends Record<string, unknown>>({ data, series, xKey = "label", kind = "area", size = "md", label }: {
  data: T[];
  series: Series[];
  xKey?: string;
  kind?: "area" | "bar";
  size?: "sm" | "md" | "lg";
  label: string;
}) {
  const gradient = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  const config = Object.fromEntries(series.map((s) => [s.key, { label: s.label, color: s.color }])) satisfies ChartConfig;
  const animation = { isAnimationActive: !reduced, animationDuration: ANIMATION_MS, animationEasing: "ease-out" as const };
  const axes = (
    <>
      <CartesianGrid vertical={false} strokeDasharray="3 3" />
      <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
      <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
      <ChartTooltip content={<ChartTooltipContent indicator={kind === "area" ? "line" : "dot"} />} />
      {series.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null}
    </>
  );
  return (
    <figure aria-label={label}>
      <ChartContainer config={config} className={cn("time-series", `time-series--${size}`)}>
        {kind === "area" ? (
          <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
            <defs>
              {series.map((s) => (
                <linearGradient key={s.key} id={`${gradient}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={`var(--color-${s.key})`} stopOpacity={0.26} />
                  <stop offset="100%" stopColor={`var(--color-${s.key})`} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            {axes}
            {series.map((s) => (
              <Area key={s.key} dataKey={s.key} type="monotone" stroke={`var(--color-${s.key})`} strokeWidth={2} fill={`url(#${gradient}-${s.key})`} {...animation} />
            ))}
          </AreaChart>
        ) : (
          <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
            {axes}
            {series.map((s) => <Bar key={s.key} dataKey={s.key} fill={`var(--color-${s.key})`} radius={3} {...animation} />)}
          </BarChart>
        )}
      </ChartContainer>
    </figure>
  );
}
