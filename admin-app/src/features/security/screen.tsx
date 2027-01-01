"use client";

import { Ban, Fingerprint, KeyRound, ShieldAlert, Timer, TriangleAlert } from "lucide-react";
import { DataTable, type Column } from "@/blocks/data-table";
import { Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { StatCard, StatGrid } from "@/blocks/stat-card";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import type { IpTag, Traffic } from "@/core/api-types";
import { describeSpan, useFilters, withFilters } from "@/core/filters";
import { fmtDateTime, fmtNumber, fmtRelative } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import { IpActions } from "./ip-actions";
import type { AuthEvent, IpLabelsResponse, Security, SuspiciousIp } from "./types";
import "./security.css";

type IpRow = IpTag & { ipHash: string; label: string };

export default function SecurityScreen() {
  const { filters, dates } = useFilters();
  const m = useMessages(messages);
  const L = useLabels();
  const sec = useApi<Security>(withFilters("admin/security", filters, dates, ["date"]), { refreshMs: 30000 });
  const tr = useApi<Traffic>(withFilters("admin/traffic", filters, dates, ["date"]), { refreshMs: 30000 });
  const lb = useApi<IpLabelsResponse>("admin/ip-labels");

  if (sec.loading || tr.loading) return <LoadingBlock rows={6} />;
  if (sec.error || !sec.data) return <ErrorState message={sec.error?.message ?? m.secUnavailable} onRetry={sec.refresh} />;
  if (tr.error || !tr.data) return <ErrorState message={tr.error?.message ?? m.trafficUnavailable} onRetry={tr.refresh} />;

  // Labels come from their own endpoint (traffic.ipLabels only covers the IPs of that response).
  const labels: Record<string, string> = { ...(tr.data.ipLabels ?? {}), ...Object.fromEntries((lb.data?.labels ?? []).map((l) => [l.ipHash, l.label])) };
  const ipRows: IpRow[] = Object.entries(tr.data.ipTags ?? {}).map(([ipHash, t]) => ({ ipHash, label: labels[ipHash] ?? "", ...t }));
  // Older API deploys omit some fields: default every list so the screen never crashes.
  const suspicious = sec.data.suspiciousIps ?? [];
  const recentAuth = sec.data.recent ?? [];
  const span = describeSpan(filters, dates);
  const ip = (hash: string) => (
    <span className="security-ip">
      <span className="security-ip__hash">{hash}</span>
      {labels[hash] ? <StatusBadge tone="info">{labels[hash]}</StatusBadge> : null}
    </span>
  );

  const suspiciousCols: Column<SuspiciousIp>[] = [
    { id: "ip", header: m.ip, grow: true, cell: (s) => ip(s.ipHash) },
    { id: "hits", header: m.failures, numeric: true, sortValue: (s) => s.hits, cell: (s) => fmtNumber(s.hits) },
    { id: "events", header: m.events, hideBelow: "lg", cell: (s) => <span className="security-events">{s.events.map((e) => <StatusBadge key={e} tone="warn">{L.authEvents[e] ?? e}</StatusBadge>)}</span> },
    { id: "last", header: m.last, sortValue: (s) => (s.lastSeen ? Date.parse(s.lastSeen) : 0), nowrap: true, muted: true, cell: (s) => fmtRelative(s.lastSeen) },
    { id: "act", header: "", cell: (s) => <IpActions ipHash={s.ipHash} label={labels[s.ipHash]} /> },
  ];
  const ipCols: Column<IpRow>[] = [
    { id: "ip", header: m.ip, grow: true, sortValue: (r) => r.label || r.ipHash, cell: (r) => ip(r.ipHash) },
    { id: "req", header: m.requests, numeric: true, sortValue: (r) => r.requests, cell: (r) => fmtNumber(r.requests) },
    { id: "accounts", header: m.accounts, numeric: true, sortValue: (r) => r.accounts, hideBelow: "md", cell: (r) => r.accounts > 1 ? <StatusBadge tone="warn">{r.accounts}</StatusBadge> : fmtNumber(r.accounts) },
    { id: "days", header: m.activeDays, numeric: true, sortValue: (r) => r.days, hideBelow: "lg", cell: (r) => fmtNumber(r.days) },
    { id: "passages", header: m.passages, numeric: true, sortValue: (r) => r.passages, hideBelow: "xl", cell: (r) => fmtNumber(r.passages) },
    { id: "act", header: "", cell: (r) => <IpActions ipHash={r.ipHash} label={r.label} /> },
  ];
  const eventCols: Column<AuthEvent>[] = [
    { id: "ts", header: m.date, sortValue: (e) => Date.parse(e.ts), nowrap: true, muted: true, cell: (e) => fmtDateTime(e.ts) },
    { id: "event", header: m.event, sortValue: (e) => e.event, cell: (e) => L.authEvents[e.event] ?? e.event },
    { id: "who", header: m.account, grow: true, cell: (e) => e.email || "–" },
    { id: "ip", header: m.ipShort, hideBelow: "lg", cell: (e) => ip(e.ipHash) },
    { id: "ok", header: m.result, cell: (e) => <StatusBadge tone={e.ok ? "ok" : "bad"}>{e.ok ? m.succeeded : m.refused}</StatusBadge> },
  ];

  return (
    <Stack className="security-screen">
      <StatGrid label={m.indicators}>
        <StatCard icon={TriangleAlert} label={m.suspicious} value={suspicious.length} tone={suspicious.length ? "warn" : "ok"} hint={span} />
        <StatCard icon={KeyRound} label={m.failedOtp} value={sec.data.failedOtp ?? 0} tone={(sec.data.failedOtp ?? 0) ? "warn" : undefined} />
        <StatCard icon={Timer} label={m.rateLimited} value={sec.data.rateLimited ?? 0} />
        <StatCard icon={Ban} label={m.blockedHits} value={sec.data.blockedHits ?? 0} />
      </StatGrid>
      <Panel icon={TriangleAlert} title={m.suspicious} description={m.suspiciousHint}>
        {suspicious.length ? <DataTable label={m.suspicious} rows={suspicious} columns={suspiciousCols} rowKey={(s) => s.ipHash} initialSort={{ id: "hits", dir: "desc" }} pageSize={10} />
          : <EmptyState title={m.noSuspicious} hint={m.noSuspiciousHint} />}
      </Panel>
      <Panel icon={Fingerprint} title={m.perIp} description={m.perIpHint}>
        {ipRows.length ? <DataTable label={m.perIpShort} rows={ipRows} columns={ipCols} rowKey={(r) => r.ipHash} initialSort={{ id: "req", dir: "desc" }} pageSize={10} /> : <EmptyState title={m.noTraffic} />}
      </Panel>
      <Panel icon={ShieldAlert} title={m.auth} description={m.authHint}>
        {recentAuth.length ? <DataTable label={m.authLabel} rows={recentAuth} columns={eventCols} rowKey={(e) => `${e.ts}-${e.event}-${e.ipHash}`} initialSort={{ id: "ts", dir: "desc" }} pageSize={10} /> : <EmptyState title={m.noEvent} />}
      </Panel>
    </Stack>
  );
}
