"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { fmtRelative } from "@/core/format";
import { invalidateQueries, useQueryStatus } from "@/core/query";
import { tr, useLocale, useMessages } from "@/core/i18n";
import { useApi } from "@/core/use-api";
import { shellMessages } from "./messages";
import { getFeature } from "@/features/registry";
import { FilterBar, FilterSync } from "./filter-bar";
import "./shell.css";

type LiveCount = { live?: { activeUsers: number } };

/** Title, live visitors, data status, search; plus the filter bar on screens that declare filters. */
export function Topbar() {
  const pathname = usePathname();
  const feature = getFeature(pathname.split("/")[1] ?? "");
  const { fetching, updatedAt } = useQueryStatus();
  const m = useMessages(shellMessages);
  const locale = useLocale();
  const live = useApi<LiveCount>("admin/overview", { refreshMs: 30000 });
  // Client clock, set after mount (reading Date.now() during render would be frozen by prerender).
  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), 10_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, []);

  return (
    <header className="topbar">
      <div className="topbar__row">
        <SidebarTrigger aria-label={m.menuToggle} />
        <h1 className="topbar__title">{feature ? tr(feature.title, locale) : m.console}</h1>
        <div className="topbar__tools">
          {live.data?.live ? (
            <Link href="/live" className="topbar__live" title={m.onlineTitle}>
              <span className="topbar__live-dot" aria-hidden /> {m.online(live.data.live.activeUsers)}
            </Link>
          ) : null}
          <span className="topbar__status" aria-live="polite">
            {fetching ? m.refreshing : updatedAt && now ? m.updated(fmtRelative(new Date(updatedAt).toISOString(), now)) : ""}
          </span>
          <Button variant="ghost" size="icon" aria-label={m.refreshAll} onClick={() => invalidateQueries("")}>
            <RefreshCw className={fetching ? "animate-spin" : undefined} aria-hidden />
          </Button>
          <Button variant="outline" size="sm" className="topbar__search" onClick={() => window.dispatchEvent(new Event("admin:palette"))}>
            <Search data-icon="inline-start" aria-hidden />
            <span className="topbar__search-label">{m.search}</span>
            <kbd className="topbar__kbd">Ctrl K</kbd>
          </Button>
        </div>
      </div>
      <Suspense fallback={null}>
        <FilterSync />
        {feature?.filters?.length ? <FilterBar keys={feature.filters} /> : null}
      </Suspense>
    </header>
  );
}
