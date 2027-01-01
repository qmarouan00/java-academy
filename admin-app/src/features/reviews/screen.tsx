"use client";

import { useMemo, useState } from "react";
import { Ban, Download, Star, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/blocks/confirm-action";
import { DataTable, type Column } from "@/blocks/data-table";
import { DetailActions, DetailField, DetailFields, DetailSheet } from "@/blocks/detail-sheet";
import { Stack, Toolbar } from "@/blocks/layout";
import { SearchField } from "@/blocks/search-field";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/core/api";
import { downloadCsv } from "@/core/csv";
import { inDateSpan, useFilters } from "@/core/filters";
import { fmtDateTime, fmtNumber } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { act } from "@/core/notify";
import { useApi } from "@/core/use-api";
import { useUrlState } from "@/core/url-state";
import type { Review, ReviewsResponse } from "./types";
import "./reviews.css";

const ALL = "all";

export default function ReviewsScreen() {
  const { dates } = useFilters();
  const m = useMessages(messages);
  const { label, courses, categories } = useLabels();
  const COURSES = { [ALL]: m.allCourses, ...Object.fromEntries(["java-avance", "base-de-donnees", "coo-uml", "recherche-operationnelle", "general"].map((k) => [k, courses[k]])) };
  const RATINGS = { [ALL]: m.allRatings, ...Object.fromEntries([5, 4, 3, 2, 1].map((n) => [String(n), m.stars(n)])) };
  const { data, error, loading, refresh } = useApi<ReviewsResponse>("admin/reviews", { refreshMs: 30000 });
  const [query, setQuery] = useUrlState("q", "", 250);
  const [course, setCourse] = useUrlState("course", ALL);
  const [rating, setRating] = useUrlState("rating", ALL);
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.reviews ?? []).filter((r) => {
      if (!inDateSpan(r.created_at, dates)) return false;
      if (course !== ALL && r.course !== course && !(course === "java-avance" && r.course === "java-academy")) return false;
      if (rating !== ALL && String(r.rating) !== rating) return false;
      return !q || `${r.message} ${r.email} ${r.author}`.toLowerCase().includes(q);
    });
  }, [data, query, course, rating, dates]);
  const open = data?.reviews.find((r) => r.id === openId);

  if (loading) return <LoadingBlock rows={6} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.unavailable} onRetry={refresh} />;

  const remove = async (id: string) => {
    if (await act(() => api.del(`admin/reviews/${encodeURIComponent(id)}`), m.deleted)) { setOpenId(null); void refresh(); }
  };
  const block = async (email: string) => {
    if (await act(() => api.post("admin/block", { type: "email", value: email, reason: m.abusive }), m.blocked(email))) void refresh();
  };
  const exportCsv = () => downloadCsv(`${m.csvName}-${new Date().toISOString().slice(0, 10)}.csv`, m.csv,
    rows.map((r) => [r.created_at, r.rating, label(courses, r.course), label(categories, r.category), r.email, r.message]));

  const columns: Column<Review>[] = [
    { id: "rating", header: m.rating, sortValue: (r) => r.rating, cell: (r) => <span className="reviews-rating">{r.rating}<Star className="reviews-rating__star" aria-hidden /></span> },
    { id: "message", header: m.message, grow: true, cell: (r) => (
      <span className="reviews-message"><span className="reviews-message__text">{r.message}</span>{r.blockedEmail ? <StatusBadge tone="bad">{m.blockedBadge}</StatusBadge> : null}</span>
    ) },
    { id: "course", header: m.course, sortValue: (r) => label(courses, r.course), hideBelow: "lg", nowrap: true, cell: (r) => label(courses, r.course) },
    { id: "category", header: m.category, sortValue: (r) => label(categories, r.category), hideBelow: "2xl", cell: (r) => <StatusBadge>{label(categories, r.category)}</StatusBadge> },
    { id: "author", header: m.author, sortValue: (r) => r.email, hideBelow: "xl", muted: true, cell: (r) => r.email || r.author || "–" },
    { id: "date", header: m.date, sortValue: (r) => Date.parse(r.created_at), nowrap: true, muted: true, cell: (r) => fmtDateTime(r.created_at) },
  ];

  return (
    <Stack className="reviews-screen">
      <Toolbar summary={<><span className="toolbar__count">{fmtNumber(rows.length)} {m.of} {fmtNumber(data.count)}</span><Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}><Download data-icon="inline-start" /> CSV</Button></>}>
        <SearchField placeholder={m.searchPlaceholder} aria-label={m.search} value={query} onChange={(e) => setQuery(e.target.value)} />
        <Select value={course} onValueChange={(v) => setCourse(String(v))} items={COURSES}>
          <SelectTrigger className="reviews-filter--course" aria-label={m.byCourse}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(COURSES).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={rating} onValueChange={(v) => setRating(String(v))} items={RATINGS}>
          <SelectTrigger className="reviews-filter--rating" aria-label={m.byRating}><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(RATINGS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
        </Select>
      </Toolbar>

      {rows.length === 0 ? <EmptyState title={m.empty} hint={m.emptyHint} />
        : <DataTable label={m.reviews} rows={rows} columns={columns} rowKey={(r) => r.id} initialSort={{ id: "date", dir: "desc" }} onRowClick={(r) => setOpenId(r.id)} />}

      <DetailSheet
        open={!!open}
        onOpenChange={(o) => !o && setOpenId(null)}
        title={open ? `${open.rating} / 5 · ${label(courses, open.course)}` : ""}
        description={open ? fmtDateTime(open.created_at) : undefined}
        footer={open ? (
          <DetailActions>
            {open.email && !open.blockedEmail ? (
              <ConfirmAction trigger={<Button variant="outline" size="sm"><Ban data-icon="inline-start" /> {m.blockAuthor}</Button>}
                title={m.blockTitle} description={m.blockDesc(open.email)} confirmLabel={m.block} onConfirm={() => block(open.email)} />
            ) : <span />}
            <ConfirmAction trigger={<Button variant="destructive" size="sm"><Trash2 data-icon="inline-start" /> {m.delete}</Button>}
              title={m.deleteTitle} description={m.deleteDesc} confirmLabel={m.delete} onConfirm={() => remove(open.id)} />
          </DetailActions>
        ) : null}
      >
        {open ? (
          <>
            <blockquote className="detail-sheet__quote">{open.message}</blockquote>
            <DetailFields>
              <DetailField label={m.category}>{label(categories, open.category)}</DetailField>
              <DetailField label={m.author}>{open.email || open.author || "–"} ({open.user_type === "verified" ? m.verified : m.guest})</DetailField>
              <DetailField label={m.page}>{open.page_url || "–"}</DetailField>
              <DetailField label={m.ipHash}><span className="code-value">{open.ip_hash}</span></DetailField>
              <DetailField label={m.signals}>
                <span className="reviews-signals">
                  {open.blockedEmail ? <StatusBadge tone="bad">{m.emailBlocked}</StatusBadge> : null}
                  {open.blockedIp ? <StatusBadge tone="bad">{m.ipBlocked}</StatusBadge> : null}
                  {!open.blockedEmail && !open.blockedIp ? m.none : null}
                </span>
              </DetailField>
            </DetailFields>
          </>
        ) : null}
      </DetailSheet>
    </Stack>
  );
}
