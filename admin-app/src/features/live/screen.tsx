"use client";

import Link from "next/link";
import { FileText, Globe2, Radio, UserRound } from "lucide-react";
import { DataTable, type Column } from "@/blocks/data-table";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { RankedBars } from "@/blocks/row-list";
import { StatCard, StatGrid } from "@/blocks/stat-card";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import type { LiveUser, Overview } from "@/core/api-types";
import { fmtDuration, fmtNumber } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import "./live.css";

const IDLE_AFTER_SEC = 60;

export default function LiveScreen() {
  const m = useMessages(messages);
  const L = useLabels();
  const { data, error, loading, refresh } = useApi<Overview>("admin/overview", { refreshMs: 10000 });
  if (loading) return <LoadingBlock rows={5} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.unavailable} onRetry={refresh} />;
  const live = data.live;
  const verified = live.users.filter((u) => u.email).length;

  const columns: Column<LiveUser>[] = [
    { id: "who", header: m.visitor, grow: true, sortValue: (u) => u.email || u.ipHash, cell: (u) => (
      <span className="live-identity">
        <span className={u.idleSec > IDLE_AFTER_SEC ? "live-identity__dot live-identity__dot--idle" : "live-identity__dot"} aria-label={u.idleSec > IDLE_AFTER_SEC ? m.idle : m.active} />
        {u.email ? <Link href={`/users?q=${encodeURIComponent(u.email)}`} className="live-identity__name">{u.email}</Link> : <span className="live-identity__name">{m.guest}</span>}
        {!u.email ? <span className="live-identity__hash">{u.ipHash}</span> : null}
        {u.ipLabel ? <StatusBadge tone="info">{u.ipLabel}</StatusBadge> : null}
      </span>
    ) },
    { id: "page", header: m.page, sortValue: (u) => u.page, nowrap: true, cell: (u) => L.pages[u.page] ?? (u.page || "–") },
    { id: "where", header: m.place, hideBelow: "lg", muted: true, nowrap: true, cell: (u) => [u.city, u.country].filter(Boolean).join(", ") || "–" },
    { id: "session", header: m.session, numeric: true, sortValue: (u) => u.sessionSec, hideBelow: "md", cell: (u) => fmtDuration(u.sessionSec) },
    { id: "idle", header: m.idleCol, numeric: true, sortValue: (u) => u.idleSec, muted: true, cell: (u) => fmtDuration(u.idleSec) },
    { id: "visits", header: m.visits, numeric: true, sortValue: (u) => u.visitCount, hideBelow: "xl", cell: (u) => fmtNumber(u.visitCount) },
  ];

  return (
    <Stack className="live-screen">
      <StatGrid label={m.presence}>
        <StatCard icon={Radio} label={m.onlineNow} value={live.activeUsers} hint={m.lastMinutes(live.windowSec / 60)} />
        <StatCard icon={UserRound} label={m.verifiedAccounts} value={verified} hint={m.guests(fmtNumber(live.activeUsers - verified))} />
        <StatCard icon={FileText} label={m.activePages} value={Object.keys(live.byPage).length} />
        <StatCard icon={Globe2} label={m.countries} value={live.byCountry.length} />
      </StatGrid>
      <Columns layout="main-side">
        <Panel icon={Radio} title={m.onlineVisitors} description={m.refreshedEvery}>
          {live.users.length ? <DataTable label={m.onlineVisitors} rows={live.users} columns={columns} rowKey={(u) => u.visitorHash} initialSort={{ id: "idle", dir: "asc" }} /> : <EmptyState title={m.nobody} hint={m.nobodyHint} />}
        </Panel>
        <Stack>
          <Panel icon={FileText} title={m.byPage}>
            <RankedBars label={m.byPage} items={Object.entries(live.byPage).sort((a, b) => b[1] - a[1]).map(([p, n]) => ({ key: p, label: L.pages[p] ?? p, value: n }))} />
          </Panel>
          <Panel icon={Globe2} title={m.byCountry}>
            <RankedBars label={m.byCountry} items={live.byCountry.map((c) => ({ key: c.countryCode, label: c.country, value: c.count }))} />
          </Panel>
        </Stack>
      </Columns>
    </Stack>
  );
}
