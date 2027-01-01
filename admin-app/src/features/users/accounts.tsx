"use client";

import { useMemo, useState } from "react";
import { Activity, Download, ShieldBan, ShieldCheck, Unplug } from "lucide-react";
import { ConfirmAction } from "@/blocks/confirm-action";
import { DataTable, type Column } from "@/blocks/data-table";
import { DetailActions, DetailField, DetailFields, DetailSheet } from "@/blocks/detail-sheet";
import { Toolbar } from "@/blocks/layout";
import { SearchField } from "@/blocks/search-field";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/core/api";
import { downloadCsv } from "@/core/csv";
import { inDateSpan, useFilters } from "@/core/filters";
import { fmtDateTime, fmtNumber, fmtRelative } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { act } from "@/core/notify";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";
import { useUrlState } from "@/core/url-state";
import { UserActivityTimeline } from "./activity";
import type { UserRow, UsersResponse } from "./types";


/** Accounts tab: filterable table (period = last seen), drawer with details, actions and activity timeline. */
export function Accounts() {
  const { dates } = useFilters();
  const m = useMessages(messages);
  const TYPES = { all: m.allTypes, verified: m.verifiedPl, guest: m.guestsPl, blocked: m.blockedPl, flagged: m.flagged };
  const { data, error, loading, refresh } = useApi<UsersResponse>("admin/users", { refreshMs: 30000 });
  const [query, setQuery] = useUrlState("q", "", 250);
  const [type, setType] = useUrlState("type", "all");
  const [openEmail, setOpenEmail] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.users ?? []).filter((u) => {
      if (!inDateSpan(u.lastSeen, dates)) return false;
      if (type === "blocked" && !u.blocked) return false;
      if (type === "flagged" && !(u.sharedIp || u.ipChanged)) return false;
      if ((type === "verified" || type === "guest") && u.type !== type) return false;
      return !q || u.email.toLowerCase().includes(q);
    });
  }, [data, query, type, dates]);
  const open = data?.users.find((u) => u.email === openEmail);

  if (loading) return <LoadingBlock rows={6} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.unavailable} onRetry={refresh} />;

  const toggleBlock = async (email: string, blocked: boolean) => {
    const done = blocked
      ? await act(() => api.post("admin/unblock", { type: "email", value: email }), m.unblocked(email))
      : await act(() => api.post("admin/block", { type: "email", value: email, reason: m.moderation }), m.blocked(email));
    if (done) void refresh();
  };
  const disconnect = async (email: string) => void (await act(() => api.post("admin/disconnect", { email }), m.disconnected(email)));
  const exportCsv = () => downloadCsv(`${m.csvName}-${new Date().toISOString().slice(0, 10)}.csv`,
    m.csv,
    rows.map((u) => [u.email, u.type, u.firstSeen, u.lastSeen, u.visitCount, u.reviewCount, u.blocked ? m.yes : m.no]));

  const columns: Column<UserRow>[] = [
    { id: "email", header: m.user, grow: true, sortValue: (u) => u.email, cell: (u) => (
      <span className="users-identity"><span className="users-identity__email">{u.email}</span>{u.blocked ? <StatusBadge tone="bad">{m.blockedBadge}</StatusBadge> : null}</span>
    ) },
    { id: "type", header: m.type, sortValue: (u) => u.type, hideBelow: "md", cell: (u) => <StatusBadge tone={u.type === "verified" ? "ok" : "neutral"}>{u.type === "verified" ? m.verified : m.guest}</StatusBadge> },
    { id: "lastSeen", header: m.seen, sortValue: (u) => Date.parse(u.lastSeen), hideBelow: "lg", nowrap: true, muted: true, cell: (u) => fmtRelative(u.lastSeen) },
    { id: "visits", header: m.visits, numeric: true, sortValue: (u) => u.visitCount, hideBelow: "xl", cell: (u) => fmtNumber(u.visitCount) },
    { id: "reviews", header: m.reviews, numeric: true, sortValue: (u) => u.reviewCount, hideBelow: "xl", cell: (u) => fmtNumber(u.reviewCount) },
    { id: "signals", header: m.signals, nowrap: true, cell: (u) => (
      <span className="users-signals">
        {u.sharedIp ? <StatusBadge tone="warn">{m.sharedIp}</StatusBadge> : null}
        {u.ipChanged ? <StatusBadge tone="warn">{m.ipChanged}</StatusBadge> : null}
        {!u.sharedIp && !u.ipChanged ? <span className="users-signals__none">–</span> : null}
      </span>
    ) },
  ];

  return (
    <div className="stack">
      <Toolbar summary={<><span className="toolbar__count">{fmtNumber(rows.length)} {m.of} {fmtNumber(data.count)}</span><Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}><Download data-icon="inline-start" /> CSV</Button></>}>
        <SearchField placeholder={m.searchPlaceholder} aria-label={m.search} value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select value={type} onValueChange={(v) => setType(String(v))} items={TYPES}>
          <SelectTrigger className="users-type" aria-label={m.byType}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(TYPES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      </Toolbar>

      {rows.length === 0 ? <EmptyState title={m.empty} hint={m.emptyHint} />
        : <DataTable label={m.users} rows={rows} columns={columns} rowKey={(u) => u.email} initialSort={{ id: "lastSeen", dir: "desc" }} onRowClick={(u) => setOpenEmail(u.email)} />}

      <DetailSheet
        open={!!open}
        onOpenChange={(o) => !o && setOpenEmail(null)}
        title={open?.email ?? ""}
        description={open ? (open.type === "verified" ? m.verifiedAccount : m.guestAccount) : undefined}
        footer={open ? (
          <DetailActions>
            <ConfirmAction destructive={false} trigger={<Button variant="outline" size="sm"><Unplug data-icon="inline-start" /> {m.disconnect}</Button>}
              title={m.disconnectTitle} description={m.disconnectDesc(open.email)} confirmLabel={m.disconnect} onConfirm={() => disconnect(open.email)} />
            <ConfirmAction destructive={!open.blocked}
              trigger={<Button variant={open.blocked ? "outline" : "destructive"} size="sm">{open.blocked ? <ShieldCheck data-icon="inline-start" /> : <ShieldBan data-icon="inline-start" />}{open.blocked ? m.unblock : m.block}</Button>}
              title={open.blocked ? m.unblockTitle : m.blockTitle}
              description={open.blocked ? m.unblockDesc(open.email) : m.blockDesc(open.email)}
              confirmLabel={open.blocked ? m.unblock : m.block} onConfirm={() => toggleBlock(open.email, open.blocked)} />
          </DetailActions>
        ) : null}
      >
        {open ? (
          <>
            <DetailFields>
              <DetailField label={m.firstVisit}>{fmtDateTime(open.firstSeen)}</DetailField>
              <DetailField label={m.lastVisit}>{fmtDateTime(open.lastSeen)} ({fmtRelative(open.lastSeen)})</DetailField>
              <DetailField label={m.visits}>{fmtNumber(open.visitCount)} · {fmtNumber(open.requestCount)} {m.requests}</DetailField>
              <DetailField label={m.publishedReviews}>{fmtNumber(open.reviewCount)}</DetailField>
              <DetailField label={m.ipAddresses}>{fmtNumber(open.ipCount)}{open.ipLabel ? ` · ${open.ipLabel}` : ""}</DetailField>
              <DetailField label={m.lastIp}><span className="code-value">{open.lastIpHash}</span></DetailField>
            </DetailFields>
            <h3 className="detail-sheet__section-title panel__title"><Activity className="panel__icon" aria-hidden /> {m.recentActivity}</h3>
            <UserActivityTimeline email={open.email} />
          </>
        ) : null}
      </DetailSheet>
    </div>
  );
}
