"use client";

import { ShieldCheck } from "lucide-react";
import { ConfirmAction } from "@/blocks/confirm-action";
import { DataTable, type Column } from "@/blocks/data-table";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { Button } from "@/components/ui/button";
import { api } from "@/core/api";
import { fmtDateTime } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { act } from "@/core/notify";
import { messages } from "./messages";
import { useApi } from "@/core/use-api";

type Block = { value: string; type: "email" | "ip"; reason: string; blockedAt: string };
type BlockedResponse = { ok: boolean; emails: Block[]; ips: Block[] };

/** Everything currently blocked (e-mails and IP fingerprints) with one-click unblock. */
export function BlockedTab() {
  const m = useMessages(messages);
  const { data, error, loading, refresh } = useApi<BlockedResponse>("admin/blocked", { refreshMs: 30000 });
  if (loading) return <LoadingBlock rows={3} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.blocksUnavailable} onRetry={refresh} />;
  const rows: Block[] = [...data.emails.map((b) => ({ ...b, type: "email" as const })), ...data.ips.map((b) => ({ ...b, type: "ip" as const }))];
  if (!rows.length) return <EmptyState title={m.noBlocks} hint={m.noBlocksHint} />;

  const unblock = async (b: Block) => {
    if (await act(() => api.post("admin/unblock", { type: b.type, value: b.value }), m.unblocked(b.value))) void refresh();
  };
  const columns: Column<Block>[] = [
    { id: "type", header: m.type, sortValue: (b) => b.type, cell: (b) => <StatusBadge tone={b.type === "ip" ? "warn" : "neutral"}>{b.type === "ip" ? m.ip : m.email}</StatusBadge> },
    { id: "value", header: m.value, sortValue: (b) => b.value, grow: true, cell: (b) => b.type === "ip" ? <span className="code-value">{b.value}</span> : b.value },
    { id: "reason", header: m.reason, hideBelow: "lg", muted: true, cell: (b) => b.reason || "–" },
    { id: "at", header: m.since, sortValue: (b) => Date.parse(b.blockedAt), hideBelow: "md", nowrap: true, muted: true, cell: (b) => fmtDateTime(b.blockedAt) },
    { id: "act", header: "", numeric: true, cell: (b) => (
      <ConfirmAction destructive={false} trigger={<Button variant="outline" size="sm"><ShieldCheck data-icon="inline-start" /> {m.unblock}</Button>} title={m.unblockQ} description={m.regainsAccess(b.value)} confirmLabel={m.unblock} onConfirm={() => unblock(b)} />
    ) },
  ];
  return <DataTable label={m.blocks} rows={rows} columns={columns} rowKey={(b) => `${b.type}:${b.value}`} initialSort={{ id: "at", dir: "desc" }} />;
}
