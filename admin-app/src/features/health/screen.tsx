"use client";

import { useMemo, useState } from "react";
import { Bug, Clock, HeartPulse, MemoryStick, Network, Server } from "lucide-react";
import { DataTable, type Column } from "@/blocks/data-table";
import { DetailField, DetailFields, DetailSheet } from "@/blocks/detail-sheet";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { StatCard, StatGrid } from "@/blocks/stat-card";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtDateTime, fmtDuration, fmtNumber, fmtPct } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { SEVERITY_TONE, useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import { ServerOverview } from "./server-overview";
import type { HealthMatrix, RouteHealth, ServerError, ServerReport } from "./types";
import "./health.css";

const SLOW_MS = 800;

export default function HealthScreen() {
  const m = useMessages(messages);
  const L = useLabels();
  const WINDOWS = { "1": m.w1, "24": m.w24, "168": m.w168 };
  const LEVELS = { all: m.allLevels, crash: m.crash, "5xx": "5xx", error: m.error, warn: m.warn };
  const [hours, setHours] = useState("24");
  const hm = useApi<HealthMatrix>(`admin/health-matrix?hours=${hours}`, { refreshMs: 30000 });
  const rep = useApi<ServerReport>("admin/server-report", { refreshMs: 15000 });
  const [level, setLevel] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const errors = useMemo(() => (rep.data?.errors ?? []).filter((e) => level === "all" || e.level === level), [rep.data, level]);

  if (hm.loading || rep.loading) return <LoadingBlock rows={6} />;
  if (hm.error || !hm.data) return <ErrorState message={hm.error?.message ?? m.matrixUnavailable} onRetry={hm.refresh} />;
  if (rep.error || !rep.data) return <ErrorState message={rep.error?.message ?? m.reportUnavailable} onRetry={rep.refresh} />;

  const routes = hm.data.routes ?? [];
  const { process: p, host } = rep.data;
  const total = routes.reduce((s, r) => s + r.requests, 0);
  const err5xx = routes.reduce((s, r) => s + r.err5xx, 0);
  const worstP95 = Math.max(0, ...routes.map((r) => r.p95Ms));
  const open = (rep.data.errors ?? []).find((e) => e.id === openId);
  const latency = (ms: number) => <span className={ms >= SLOW_MS ? "health-latency health-latency--slow" : "health-latency"}>{fmtNumber(ms)} ms</span>;

  const routeCols: Column<RouteHealth>[] = [
    { id: "route", header: m.endpoint, grow: true, sortValue: (r) => r.route, cell: (r) => r.route },
    { id: "req", header: m.requests, numeric: true, sortValue: (r) => r.requests, cell: (r) => fmtNumber(r.requests) },
    { id: "e4", header: "4xx", numeric: true, sortValue: (r) => r.err4xx, hideBelow: "lg", muted: true, cell: (r) => fmtNumber(r.err4xx) },
    { id: "e5", header: "5xx", sortValue: (r) => r.errorRate5xx, cell: (r) => <StatusBadge tone={r.errorRate5xx >= 5 ? "bad" : r.errorRate5xx > 0 ? "warn" : "ok"}>{fmtPct(r.errorRate5xx)}</StatusBadge> },
    { id: "p50", header: "p50", numeric: true, sortValue: (r) => r.p50Ms, hideBelow: "md", cell: (r) => latency(r.p50Ms) },
    { id: "p95", header: "p95", numeric: true, sortValue: (r) => r.p95Ms, cell: (r) => latency(r.p95Ms) },
    { id: "p99", header: "p99", numeric: true, sortValue: (r) => r.p99Ms, hideBelow: "xl", cell: (r) => latency(r.p99Ms) },
  ];
  const errorCols: Column<ServerError>[] = [
    { id: "ts", header: m.date, sortValue: (e) => Date.parse(e.ts), nowrap: true, muted: true, cell: (e) => fmtDateTime(e.ts) },
    { id: "level", header: m.level, sortValue: (e) => e.level, cell: (e) => <StatusBadge tone={SEVERITY_TONE[e.level] ?? "neutral"}>{L.severity[e.level] ?? e.level}</StatusBadge> },
    { id: "message", header: m.message, grow: true, cell: (e) => e.message },
    { id: "source", header: m.source, hideBelow: "lg", muted: true, cell: (e) => e.source },
  ];

  return (
    <Stack className="health-screen">
      <StatGrid label={m.serverHealth}>
        <StatCard icon={Clock} label={m.uptime} value={fmtDuration(p.uptimeSec)} tone={rep.data.power.online ? "ok" : "bad"} hint={rep.data.power.online ? m.online : m.offline} />
        <StatCard icon={Network} label={m.requests} value={total} hint={m.over(WINDOWS[hours as keyof typeof WINDOWS])} />
        <StatCard icon={Bug} label={m.errors5xx} value={fmtPct(total ? (err5xx / total) * 100 : 0)} tone={err5xx ? "warn" : "ok"} hint={m.responses(fmtNumber(err5xx))} />
        <StatCard icon={HeartPulse} label={m.worstP95} value={`${fmtNumber(worstP95)} ms`} tone={worstP95 >= SLOW_MS ? "warn" : undefined} />
        <StatCard icon={MemoryStick} label={m.hostMemory} value={`${host.usedMemPct} %`} tone={host.usedMemPct > 85 ? "bad" : undefined} hint={`${fmtNumber(host.totalMemMb - host.freeMemMb)} / ${fmtNumber(host.totalMemMb)} ${m.mb}`} />
      </StatGrid>

      <ServerOverview report={rep.data} />

      <Panel icon={Network} title={m.endpoints} description={m.endpointsHint} actions={
        <Select value={hours} onValueChange={(v) => setHours(String(v))} items={WINDOWS}>
          <SelectTrigger size="sm" className="health-window" aria-label={m.window}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(WINDOWS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      }>
        {routes.length ? <DataTable label={m.endpoints} rows={routes} columns={routeCols} rowKey={(r) => r.route} initialSort={{ id: "req", dir: "desc" }} pageSize={10} /> : <EmptyState title={m.noRequest} hint={m.noRequestHint} />}
      </Panel>

      <Columns layout="two">
        <Panel icon={Bug} title={m.errorLog} description={m.entries(fmtNumber((rep.data.errors ?? []).length))} actions={
          <Select value={level} onValueChange={(v) => setLevel(String(v))} items={LEVELS}>
            <SelectTrigger size="sm" className="health-window" aria-label={m.level}><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(LEVELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
        }>
          {errors.length ? <DataTable label={m.errorsLabel} rows={errors} columns={errorCols} rowKey={(e) => e.id} initialSort={{ id: "ts", dir: "desc" }} onRowClick={(e) => setOpenId(e.id)} pageSize={10} />
            : <EmptyState title={m.noError} hint={m.noErrorHint} />}
        </Panel>
      </Columns>

      <DetailSheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)} title={open ? `${L.severity[open.level] ?? open.level} · ${open.source}` : ""} description={open ? fmtDateTime(open.ts) : undefined}>
        {open ? (
          <>
            <p className="detail-sheet__quote">{open.message}</p>
            <DetailFields><DetailField label={m.source}>{open.source}</DetailField><DetailField label={m.id}><span className="code-value">{open.id}</span></DetailField></DetailFields>
            {open.stack ? <><h3 className="detail-sheet__section-title"><Server className="panel__icon" aria-hidden /> {m.stack}</h3><pre className="health-stack">{open.stack}</pre></> : null}
          </>
        ) : null}
      </DetailSheet>
    </Stack>
  );
}
