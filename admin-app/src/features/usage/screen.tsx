"use client";

import { Activity, BookOpen, Bot, ChartColumn, Cpu, ImageIcon, PanelTop, Puzzle, SearchX, Timer, TriangleAlert, Users, Waypoints, Zap } from "lucide-react";
import { DataTable, type Column } from "@/blocks/data-table";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { RankedBars, Row, RowList } from "@/blocks/row-list";
import { StatCard, StatGrid } from "@/blocks/stat-card";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { TimeSeries } from "@/blocks/time-series";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { describeSpan, useFilters, withFilters } from "@/core/filters";
import { fmtNumber, fmtPct, fmtRelative } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import { useUrlState } from "@/core/url-state";
import type { AiUsageResponse, FeatureStat, FeaturesResponse, Topic } from "./types";
import "./usage.css";

export default function UsageScreen() {
  const m = useMessages(messages);
  const [tab, setTab] = useUrlState("tab", "features");
  return (
    <Tabs value={tab} onValueChange={(v) => setTab(String(v))} className="usage-screen">
      <TabsList>
        <TabsTrigger value="features"><Puzzle aria-hidden /> {m.features}</TabsTrigger>
        <TabsTrigger value="ai"><Bot aria-hidden /> {m.ai}</TabsTrigger>
      </TabsList>
      <TabsContent value="features"><FeaturesTab /></TabsContent>
      <TabsContent value="ai"><AiTab /></TabsContent>
    </Tabs>
  );
}

const failTone = (pct: number) => (pct >= 10 ? "bad" : pct >= 3 ? "warn" : "ok");

function FeaturesTab() {
  const { filters, dates } = useFilters();
  const m = useMessages(messages);
  const L = useLabels();
  const page = (p: string) => L.pages[p] ?? (p || "–");
  const DAILY = [
    { key: "count", label: m.events, color: "var(--chart-1)" },
    { key: "failures", label: m.failures, color: "var(--chart-4)" },
  ];
  const { data, error, loading, refresh } = useApi<FeaturesResponse>(withFilters("admin/features", filters, dates, ["date", "page"]), { refreshMs: 30000 });
  if (loading) return <LoadingBlock rows={5} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.statsUnavailable} onRetry={refresh} />;
  if (data.totalEvents === 0) return <EmptyState title={m.noEvents} hint={m.noEventsHint} />;

  const failureRate = (data.failures / data.totalEvents) * 100;
  const featureCols: Column<FeatureStat>[] = [
    { id: "feature", header: m.feature, sortValue: (f) => f.feature, className: "usage-feature-id", cell: (f) => f.feature },
    { id: "page", header: m.page, sortValue: (f) => f.page, hideBelow: "md", cell: (f) => page(f.page) },
    { id: "count", header: m.uses, numeric: true, sortValue: (f) => f.count, cell: (f) => fmtNumber(f.count) },
    { id: "users", header: m.users, numeric: true, sortValue: (f) => f.users, hideBelow: "lg", cell: (f) => fmtNumber(f.users) },
    { id: "fail", header: m.failures, sortValue: (f) => f.failureRate, cell: (f) => <StatusBadge tone={failTone(f.failureRate)}>{fmtPct(f.failureRate)}</StatusBadge> },
    { id: "ms", header: m.avgDuration, numeric: true, sortValue: (f) => f.avgMs, hideBelow: "xl", cell: (f) => `${fmtNumber(f.avgMs)} ms` },
    { id: "last", header: m.lastUse, sortValue: (f) => (f.lastSeen ? Date.parse(f.lastSeen) : 0), hideBelow: "2xl", nowrap: true, muted: true, cell: (f) => fmtRelative(f.lastSeen) },
  ];
  const topicCols: Column<Topic>[] = [
    { id: "topic", header: m.topic, grow: true, sortValue: (t) => t.topic, cell: (t) => t.topic },
    { id: "page", header: m.course, sortValue: (t) => t.page, hideBelow: "md", nowrap: true, muted: true, cell: (t) => page(t.page) },
    { id: "views", header: m.views, numeric: true, sortValue: (t) => t.views, cell: (t) => fmtNumber(t.views) },
    { id: "done", header: m.completed, numeric: true, sortValue: (t) => t.completions, cell: (t) => fmtNumber(t.completions) },
    { id: "rate", header: m.rate, numeric: true, sortValue: (t) => t.completionRate, cell: (t) => `${t.completionRate} %` },
  ];

  return (
    <Stack>
      <StatGrid label={m.periodUsage}>
        <StatCard icon={Zap} label={m.events} value={data.totalEvents} hint={describeSpan(filters, dates)} />
        <StatCard icon={Users} label={m.activeUsers} value={data.uniqueUsers} />
        <StatCard icon={TriangleAlert} label={m.failureRate} value={fmtPct(failureRate)} tone={failureRate > 10 ? "bad" : undefined} hint={m.failuresCount(fmtNumber(data.failures))} />
      </StatGrid>
      {data.daily.length > 1 ? (
        <Panel icon={Activity} title={m.perDay}>
          <TimeSeries label={m.eventsPerDay} data={data.daily} series={DAILY} xKey="day" kind="bar" size="sm" />
        </Panel>
      ) : null}
      <Panel icon={Puzzle} title={m.features} description={m.sortHint}>
        <DataTable label={m.features} rows={data.features} columns={featureCols} rowKey={(f) => `${f.feature}:${f.page}`} initialSort={{ id: "count", dir: "desc" }} pageSize={10} />
      </Panel>
      <Columns layout="two">
        <Panel icon={BookOpen} title={m.topics} description={m.mostViewed}>
          {data.topics.length ? <DataTable label={m.topicsLabel} rows={data.topics} columns={topicCols} rowKey={(t) => `${t.topic}:${t.page}`} initialSort={{ id: "views", dir: "desc" }} pageSize={10} /> : <p className="row-list__empty">{m.noData}</p>}
        </Panel>
        <Stack>
          <Panel icon={SearchX} title={m.zeroHits} description={m.zeroHitsHint}>
            <RowList empty={m.noZeroHits} label={m.zeroHits}>
              {data.zeroHitSearches.map((s) => <Row key={`${s.query}:${s.page}`} label={s.query}>{s.count}×</Row>)}
            </RowList>
          </Panel>
          <Panel icon={PanelTop} title={m.perPage}>
            <RankedBars label={m.perPage} format={fmtNumber} items={data.byPage.map((p) => ({ key: p.page, label: page(p.page), value: p.count, hint: p.failures ? m.failuresCount(String(p.failures)) : undefined }))} />
          </Panel>
          <Panel icon={ImageIcon} title={m.captures}>
            <ul className="usage-coverage">
              {data.snapshotCoverage.map((c) => <li key={c.id}><div className="usage-coverage__value">{fmtNumber(c.count)}</div><div className="usage-coverage__label">{c.label}</div></li>)}
            </ul>
          </Panel>
        </Stack>
      </Columns>
    </Stack>
  );
}


function AiTab() {
  const { filters, dates } = useFilters();
  const m = useMessages(messages);
  const AI_SERIES = [
    { key: "count", label: m.calls, color: "var(--chart-1)" },
    { key: "failures", label: m.failures, color: "var(--chart-4)" },
  ];
  const { data, error, loading, refresh } = useApi<AiUsageResponse>(withFilters("admin/ai-usage", filters, dates, ["date"]), { refreshMs: 30000 });
  if (loading) return <LoadingBlock rows={5} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.aiUnavailable} onRetry={refresh} />;
  if (data.total === 0) return <EmptyState title={m.noCalls} hint={m.noCallsHint} />;
  return (
    <Stack>
      <StatGrid label={m.aiUsage}>
        <StatCard icon={Bot} label={m.calls} value={data.total} hint={m.keys(fmtNumber(data.byok), fmtNumber(data.serverKey))} />
        <StatCard icon={TriangleAlert} label={m.failureRate} value={fmtPct(data.failureRate)} tone={data.failureRate > 10 ? "bad" : undefined} hint={m.retries(fmtNumber(data.retries))} />
        <StatCard icon={ChartColumn} label={m.tokens} value={data.promptTokens + data.completionTokens} hint={m.tokensSplit(fmtNumber(data.promptTokens), fmtNumber(data.completionTokens))} />
        <StatCard icon={Timer} label={m.avgLatency} value={`${fmtNumber(data.avgMs)} ms`} />
      </StatGrid>
      <Panel icon={ChartColumn} title={m.callsPerDay}>
        <TimeSeries label={m.aiCallsPerDay} data={data.daily} series={AI_SERIES} xKey="day" kind="bar" size="sm" />
      </Panel>
      <Columns layout="two">
        <Panel icon={Cpu} title={m.byModel}>
          <RowList empty={m.noData} label={m.byModel}>{data.byModel.map((row) => <Row key={row.model} label={row.model}>{fmtNumber(row.count)} · {fmtNumber(row.tokens)} {m.tokensWord} · {fmtNumber(row.avgMs)} ms</Row>)}</RowList>
        </Panel>
        <Panel icon={Waypoints} title={m.bySource}>
          <RowList empty={m.noData} label={m.bySource}>{data.bySource.map((s) => <Row key={`${s.source}:${s.subject}`} label={`${s.source} · ${s.subject}`}>{fmtNumber(s.count)}{s.failures ? ` · ${m.failuresCount(String(s.failures))}` : ""}</Row>)}</RowList>
        </Panel>
      </Columns>
    </Stack>
  );
}
