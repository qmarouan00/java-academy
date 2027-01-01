"use client";

import { useMemo } from "react";
import { Download } from "lucide-react";
import { DataTable, type Column } from "@/blocks/data-table";
import { Stack, Toolbar } from "@/blocks/layout";
import { SearchField } from "@/blocks/search-field";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { downloadCsv } from "@/core/csv";
import { inDateSpan, useFilters } from "@/core/filters";
import { fmtDateTime, fmtNumber } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import { useUrlState } from "@/core/url-state";
import type { AuditEntry, AuditResponse } from "./types";
import "./audit.css";

const short = (v: unknown) => (v === null || v === undefined ? "–" : typeof v === "object" ? JSON.stringify(v) : String(v));
const who = (e: AuditEntry) => e.reason.match(/\[([^\]]+)\]/)?.[1] ?? e.source;

export default function AuditScreen() {
  const { dates } = useFilters();
  const m = useMessages(messages);
  const { auditAction } = useLabels();
  const SOURCES = { all: m.allSources, ui: m.console, ai: m.ai };
  const { data, error, loading, refresh } = useApi<AuditResponse>("admin/audit", { refreshMs: 30000 });
  const [query, setQuery] = useUrlState("q", "", 250);
  const [source, setSource] = useUrlState("source", "all");
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.entries ?? []).filter((e) =>
      inDateSpan(e.ts, dates) && (source === "all" || e.source === source) && (!q || `${auditAction(e.action)} ${e.target} ${who(e)}`.toLowerCase().includes(q)));
  }, [data, query, source, dates, auditAction]);

  if (loading) return <LoadingBlock rows={6} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.unavailable} onRetry={refresh} />;

  const columns: Column<AuditEntry>[] = [
    { id: "ts", header: m.date, sortValue: (e) => Date.parse(e.ts), nowrap: true, muted: true, cell: (e) => fmtDateTime(e.ts) },
    { id: "action", header: m.action, sortValue: (e) => auditAction(e.action), nowrap: true, className: "audit-action", cell: (e) => auditAction(e.action) },
    { id: "target", header: m.target, grow: true, cell: (e) => e.target },
    { id: "change", header: m.change, hideBelow: "xl", muted: true, className: "audit-change", cell: (e) => `${short(e.before)} → ${short(e.after)}` },
    { id: "source", header: m.source, hideBelow: "lg", cell: (e) => <StatusBadge tone={e.source === "ai" ? "info" : "neutral"}>{SOURCES[e.source as keyof typeof SOURCES] ?? e.source}</StatusBadge> },
    { id: "who", header: m.author, sortValue: who, hideBelow: "md", muted: true, cell: who },
  ];

  return (
    <Stack className="audit-screen">
      <Toolbar summary={<><span className="toolbar__count">{m.entries(fmtNumber(rows.length))}</span><Button variant="outline" size="sm" disabled={!rows.length}
        onClick={() => downloadCsv(`audit-${new Date().toISOString().slice(0, 10)}.csv`, m.csv, rows.map((e) => [e.ts, auditAction(e.action), e.target, short(e.before), short(e.after), e.source, who(e)]))}>
        <Download data-icon="inline-start" /> CSV</Button></>}>
        <SearchField placeholder={m.searchPlaceholder} aria-label={m.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select value={source} onValueChange={(v) => setSource(String(v))} items={SOURCES}>
          <SelectTrigger className="audit-filter--source" aria-label={m.source}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(SOURCES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      </Toolbar>
      {rows.length === 0 ? <EmptyState title={m.empty} hint={m.emptyHint} />
        : <DataTable label={m.log} rows={rows} columns={columns} rowKey={(e) => String(e.id)} initialSort={{ id: "ts", dir: "desc" }} />}
    </Stack>
  );
}
