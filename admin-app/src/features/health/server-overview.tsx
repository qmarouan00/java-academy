"use client";

import { Cpu, Database, Gauge, Power, Server, Sparkles } from "lucide-react";
import { Panel } from "@/blocks/panel";
import { Progress } from "@/components/ui/progress";
import { fmtDuration, fmtNumber } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { cn } from "@/lib/utils";
import { messages } from "./messages";
import type { ServerReport } from "./types";

type Tone = "ok" | "warn" | "bad";

/** One picture of the server: subsystem status, memory split, CPU load, storage. Tolerates older API payloads. */
export function ServerOverview({ report }: { report: ServerReport }) {
  const m = useMessages(messages);
  const { process: p, host, power } = report;
  const subs = report.subsystems ?? {};
  const services = report.services ?? [];
  const activeServices = services.filter((s) => s.enabled).length;

  const totalMb = host?.totalMemMb ?? 0;
  const usedMb = totalMb - (host?.freeMemMb ?? 0);
  const appMb = Math.min(p?.rssMb ?? 0, usedMb);
  const pct = (mb: number) => (totalMb ? (mb / totalMb) * 100 : 0);
  const cores = host?.cpus || 1;
  const loads = host?.loadAvg ?? [];

  const tiles: { name: string; value: string; tone: Tone; icon: typeof Power }[] = [
    { name: m.platform, value: power?.online === false ? m.offlineTile : m.onlineFor(fmtDuration(p?.uptimeSec)), tone: power?.online === false ? "bad" : "ok", icon: Power },
    { name: m.java, value: subs.java ? (subs.java.ok ? subs.java.version : m.unavailable) : m.unknown, tone: subs.java ? (subs.java.ok ? "ok" : "bad") : "warn", icon: Cpu },
    { name: m.lsp, value: subs.lsp ? (subs.lsp.available ? m.sessions(subs.lsp.activeSessions, subs.lsp.maxSessions) : m.unavailable) : m.unknown, tone: subs.lsp ? (subs.lsp.available ? "ok" : "warn") : "warn", icon: Sparkles },
    { name: m.sql, value: subs.sql?.engine ?? m.unknown, tone: subs.sql ? "ok" : "warn", icon: Database },
    { name: m.services, value: services.length ? m.activeOf(activeServices, services.length) : m.unknown, tone: !services.length ? "warn" : activeServices === services.length ? "ok" : "warn", icon: Server },
  ];

  return (
    <Panel icon={Server} title={m.glance} description={host ? m.hostLine(cores, fmtNumber(totalMb), p?.nodeVersion ?? "?") : undefined}>
      <div className="server-overview">
        <ul className="server-tiles" aria-label={m.components}>
          {tiles.map((t) => (
            <li key={t.name} className={cn("server-tile", `server-tile--${t.tone}`)}>
              <t.icon className="server-tile__icon" aria-hidden />
              <div className="server-tile__text"><div className="server-tile__name">{t.name}</div><div className="server-tile__value">{t.value}</div></div>
            </li>
          ))}
        </ul>

        <div className="server-metrics">
        {host ? (
          <section className="server-section" aria-label={m.memory}>
            <h3 className="server-section__title"><span>{m.memory}</span><span>{m.used(host.usedMemPct)}</span></h3>
            <div className="server-memory" role="img" aria-label={m.memoryAria(fmtNumber(appMb), fmtNumber(usedMb - appMb), fmtNumber(totalMb - usedMb))}>
              <div className="server-memory__part server-memory__part--app" style={{ width: `${pct(appMb)}%` }} />
              <div className="server-memory__part server-memory__part--other" style={{ width: `${pct(usedMb - appMb)}%` }} />
            </div>
            <div className="server-legend">
              <span className="server-legend__item"><span className="server-legend__swatch server-legend__swatch--app" />{m.app} {fmtNumber(appMb)} {m.mb}</span>
              <span className="server-legend__item"><span className="server-legend__swatch server-legend__swatch--other" />{m.others} {fmtNumber(usedMb - appMb)} {m.mb}</span>
              <span className="server-legend__item"><span className="server-legend__swatch server-legend__swatch--free" />{m.free} {fmtNumber(totalMb - usedMb)} {m.mb}</span>
            </div>
          </section>
        ) : null}

        {loads.length ? (
          <section className="server-section" aria-label={m.cpu}>
            <h3 className="server-section__title"><span className="server-section__label"><Gauge className="server-section__icon" aria-hidden /> {m.cpu}</span><span>{m.ofCores(cores)}</span></h3>
            <div className="server-load">
              {["1 min", "5 min", "15 min"].map((label, i) => {
                const v = Math.min(100, Math.round(((loads[i] ?? 0) / cores) * 100));
                return (
                  <div key={label} className="server-load__item">
                    <div className="server-load__label"><span>{label}</span><span className="server-load__value">{v} %</span></div>
                    <Progress value={v} aria-label={m.loadOver(label)} />
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        </div>

        {report.storageKb ? (
          <p className="server-storage" aria-label={m.dataFiles}>
            {m.data}{" "}
            {Object.entries(report.storageKb).sort((x, y) => y[1] - x[1]).map(([k, kb], i) => (
              <span key={k}>{i ? " · " : ""}{k} <span className="server-storage__value">{kb >= 1024 ? `${(kb / 1024).toFixed(1)} ${m.mb}` : `${kb.toFixed(1)} ${m.ko}`}</span></span>
            ))}
          </p>
        ) : null}
      </div>
    </Panel>
  );
}
