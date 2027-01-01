"use client";

import Link from "next/link";
import { Activity, ArrowLeftRight, ArrowRight, CircleCheck, Clock, Eye, Globe2, History, MessageSquareText, Radio, Star, TriangleAlert, Users } from "lucide-react";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { RankedBars, Row, RowList } from "@/blocks/row-list";
import { StatCard, StatGrid } from "@/blocks/stat-card";
import { ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { TimeSeries } from "@/blocks/time-series";
import type { AlertsResponse, Analytics, AuditResponse, Overview, ReviewsResponse } from "@/core/api-types";
import { describeSpan, inDateSpan, useFilters, withFilters } from "@/core/filters";
import { fmtDuration, fmtNumber, fmtPct, fmtRelative } from "@/core/format";
import { useLocale, useMessages } from "@/core/i18n";
import { SEVERITY_TONE, useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import "./overview.css";


export default function OverviewScreen() {
  const { filters, dates } = useFilters();
  const m = useMessages(messages);
  const L = useLabels();
  const locale = useLocale();
  const SERIES = [
    { key: "count", label: m.requests, color: "var(--chart-1)" },
    { key: "visitors", label: m.visitors, color: "var(--chart-2)" },
  ];
  const ov = useApi<Overview>("admin/overview", { refreshMs: 15000 });
  const an = useApi<Analytics>(withFilters("admin/analytics", filters, dates, ["date", "country", "page", "userType"]), { refreshMs: 30000 });
  const reviews = useApi<ReviewsResponse>("admin/reviews", { refreshMs: 30000 });
  const alerts = useApi<AlertsResponse>("admin/alerts", { refreshMs: 30000 });
  const audit = useApi<AuditResponse>("admin/audit"); // admin only: a 403 hides the panel

  if (ov.loading || an.loading) return <LoadingBlock rows={6} />;
  if (ov.error || !ov.data) return <ErrorState message={ov.error?.message ?? m.unavailable} onRetry={ov.refresh} />;
  if (an.error || !an.data) return <ErrorState message={an.error?.message ?? m.statsUnavailable} onRetry={an.refresh} />;

  const { server, live, blocked } = ov.data;
  const { visitors, traffic, series, granularity, geo } = an.data;
  const failures = traffic.byStatus["4xx"] + traffic.byStatus["5xx"];
  const failureRate = traffic.totalRequests ? (failures / traffic.totalRequests) * 100 : 0;
  const peak = Math.max(0, ...series.map((p) => p.count));
  const periodReviews = (reviews.data?.reviews ?? []).filter((r) => inDateSpan(r.created_at, dates));
  const avg = periodReviews.length ? periodReviews.reduce((s, r) => s + r.rating, 0) / periodReviews.length : 0;
  const recentAudit = audit.error ? null : (audit.data?.entries ?? []).slice(0, 5);
  const alertList = alerts.data?.alerts ?? [];
  const span = describeSpan(filters, dates);

  return (
    <Stack className="overview-screen">
      <StatGrid label={m.indicators}>
        <StatCard icon={Eye} label={m.pageviews} value={visitors.pageviews} hint={span} />
        <StatCard icon={Users} label={m.uniqueVisitors} value={visitors.uniqueVisitors} hint={span} />
        <StatCard icon={ArrowLeftRight} label={m.requests} value={traffic.totalRequests} hint={m.inError(fmtPct(failureRate))} tone={failureRate > 5 ? "bad" : undefined} />
        <StatCard icon={Star} label={m.reviews} value={periodReviews.length} hint={periodReviews.length ? m.average(avg.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })) : m.noneInPeriod} />
        <StatCard icon={Radio} label={m.online} value={live.activeUsers} hint={m.overMinutes(live.windowSec / 60)} href="/live" />
        <StatCard icon={Clock} label={m.uptime} value={fmtDuration(server.uptimeSec)} tone={server.online ? "ok" : "bad"} hint={server.online ? m.up : m.down} />
      </StatGrid>

      <Columns layout="main-side" stretch>
        <Panel icon={Activity} title={m.traffic} description={`${span} · ${L.granularity[granularity]}`}>
          <TimeSeries label={m.trafficPeriod} data={series} series={SERIES} />
          <p className="time-series__meta overview-chart__meta">
            <span>{m.peak} <span className="time-series__meta-value">{fmtNumber(peak)}</span> {m.requestsWord}</span>
            <span>{m.total} <span className="time-series__meta-value">{fmtNumber(traffic.totalRequests)}</span></span>
          </p>
        </Panel>

        <Panel as="aside" icon={TriangleAlert} title={m.watch} description={alertList.length ? m.activeAlerts(alertList.length) : m.noAlerts} actions={<Link href="/alerts" className="link-more">{m.manage}</Link>}>
          <div className="overview-alerts">
            {alertList.length === 0 ? (
              <p className="overview-ok"><CircleCheck className="overview-ok__icon" aria-hidden /> {m.allGood}</p>
            ) : (
              <ul className="overview-alerts">
                {alertList.slice(0, 3).map((a) => (
                  <li key={a.id} className="overview-alert">
                    <div className="overview-alert__head"><StatusBadge tone={SEVERITY_TONE[a.severity] ?? "neutral"}>{L.severity[a.severity] ?? a.severity}</StatusBadge><span className="overview-alert__title">{a.title}</span></div>
                    <p className="overview-alert__detail">{a.detail}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="overview-system">
              <RowList label={m.serviceHealth}>
                <Row label="Java" muted><StatusBadge tone={server.java.ok ? "ok" : "bad"}>{server.java.ok ? server.java.version : m.unavailableShort}</StatusBadge></Row>
                <Row label="LSP" muted><StatusBadge tone={server.lsp.available ? "ok" : "warn"}>{server.lsp.available ? `${server.lsp.activeSessions}/${server.lsp.maxSessions}` : m.unavailableShort}</StatusBadge></Row>
                <Row label="SQL" muted><StatusBadge tone="info">{server.sql.engine}</StatusBadge></Row>
                <Row label={m.blocked} muted strong>{fmtNumber(blocked.ips)} IP · {fmtNumber(blocked.emails)} {m.emails}</Row>
              </RowList>
            </div>
          </div>
        </Panel>
      </Columns>

      <Columns layout="three">
        <Panel icon={MessageSquareText} title={m.periodReviews} actions={<Link href="/reviews" className="link-more">{m.seeAll} <ArrowRight className="link-more__icon" aria-hidden /></Link>}>
          {periodReviews.length === 0 ? <p className="row-list__empty">{m.noReviews}</p> : (
            <ul className="overview-reviews">
              {periodReviews.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <Link href={`/reviews?q=${encodeURIComponent(r.message.slice(0, 40))}`} className="overview-review">
                    <span className="overview-review__rating">{r.rating}<Star className="overview-review__star" aria-hidden /></span>
                    <span className="overview-review__text">
                      <span className="overview-review__message">{r.message}</span>
                      <span className="overview-review__meta">{L.label(L.courses, r.course)} · {fmtRelative(r.created_at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel icon={Eye} title={m.pages} description={m.requestsPerPage}>
          <RankedBars label={m.pages} format={fmtNumber} items={Object.entries(traffic.byPage).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ key: id, label: L.pages[id] ?? id, value: n }))} />
        </Panel>

        <Panel icon={Globe2} title={m.countries} description={m.visitorsPerCountry}>
          <RankedBars label={m.countries} format={fmtNumber} items={geo.countries.slice(0, 6).map((c) => ({ key: c.countryCode, label: c.country, value: c.visitors }))} />
        </Panel>

        {recentAudit ? (
          <Panel icon={History} title={m.adminActivity} actions={<Link href="/audit" className="link-more">{m.log} <ArrowRight className="link-more__icon" aria-hidden /></Link>}>
            <RowList empty={m.noActions} label={m.lastActions}>
              {recentAudit.map((e) => (
                <Row key={e.id} label={<>{L.auditAction(e.action)} <span className="overview-activity__target">{e.target}</span></>}>{fmtRelative(e.ts)}</Row>
              ))}
            </RowList>
          </Panel>
        ) : null}
      </Columns>
    </Stack>
  );
}
