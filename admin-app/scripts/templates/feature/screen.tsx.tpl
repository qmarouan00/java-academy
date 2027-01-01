"use client";

import { Box } from "lucide-react";
import { Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { EmptyState, ErrorState, LoadingBlock } from "@/blocks/states";
import { useMessages } from "@/core/i18n";
import { useApi } from "@/core/use-api";
import { messages } from "./messages";
import type { __Pascal__Response } from "./types";
import "./__id__.css";

export default function __Pascal__Screen() {
  const m = useMessages(messages);
  const { data, error, loading, refresh } = useApi<__Pascal__Response>("admin/overview");
  if (loading) return <LoadingBlock />;
  if (error || !data) return <ErrorState message={error?.message ?? m.unavailable} onRetry={refresh} />;
  return (
    <Stack className="__id__-screen">
      <Panel icon={Box} title="__Title__">
        <EmptyState title={m.emptyTitle} hint={m.emptyHint} />
      </Panel>
    </Stack>
  );
}
