"use client";

import { useState } from "react";
import { Database, DatabaseBackup, Download, Eraser, PackageMinus, RotateCw, Trash2, Wrench } from "lucide-react";
import { ConfirmAction } from "@/blocks/confirm-action";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { SettingList } from "@/blocks/setting-row";
import { Button } from "@/components/ui/button";
import { api } from "@/core/api";
import { useMessages } from "@/core/i18n";
import { act } from "@/core/notify";
import { messages } from "./messages";
import "./system.css";

type Action = { id: string; title: string; desc: string; icon: React.ReactNode; confirm?: string };


export default function SystemScreen() {
  const m = useMessages(messages);
  const [busy, setBusy] = useState<string | null>(null);
  const MAINTENANCE: Action[] = [
    { id: "checkpoint_wal", title: m.walTitle, desc: m.walDesc, icon: <Database aria-hidden /> },
    { id: "prune_raw", title: m.pruneTitle, desc: m.pruneDesc, icon: <Eraser aria-hidden />, confirm: m.pruneConfirm },
    { id: "clear_errors", title: m.errorsTitle, desc: m.errorsDesc, icon: <Trash2 aria-hidden />, confirm: m.errorsConfirm },
    { id: "clear_gui_cache", title: m.guiTitle, desc: m.guiDesc, icon: <PackageMinus aria-hidden /> },
  ];

  async function backup() {
    setBusy("backup");
    await act(async () => {
      const res = await fetch("/api/proxy/admin/backup", { cache: "no-store" });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? m.httpError(res.status));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `learn-academy-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, m.backupDone);
    setBusy(null);
  }

  async function run(a: Action) {
    setBusy(a.id);
    await act(() => api.post("admin/maintenance", { action: a.id }), m.taskDone(a.title));
    setBusy(null);
  }

  return (
    <Columns layout="two" className="system-screen">
      <Stack>
        <Panel icon={DatabaseBackup} title={m.backup} description={m.backupDesc}>
          <Button size="sm" onClick={() => void backup()} disabled={busy === "backup"}><Download data-icon="inline-start" /> {busy === "backup" ? m.preparing : m.download}</Button>
          <p className="system-note">{m.backupNote}</p>
        </Panel>
        <Panel icon={RotateCw} title={m.restart} description={m.restartDesc}>
          <ConfirmAction
            trigger={<Button variant="destructive" size="sm"><RotateCw data-icon="inline-start" /> {m.restartServer}</Button>}
            title={m.restartTitle}
            description={m.restartConfirm}
            confirmLabel={m.restartShort}
            onConfirm={async () => void (await act(() => api.post("admin/restart"), m.restarting))}
          />
        </Panel>
      </Stack>
      <Panel icon={Wrench} title={m.maintenance} description={m.maintenanceDesc}>
        <SettingList legend={m.maintenanceLegend}>
          {MAINTENANCE.map((a) => (
            <div key={a.id} className="setting-row">
              <div className="setting-row__text"><div className="system-task__title">{a.title}</div><div className="setting-row__hint">{a.desc}</div></div>
              <div className="setting-row__control">
                {a.confirm ? (
                  <ConfirmAction trigger={<Button variant="outline" size="sm" disabled={busy === a.id}>{a.icon}{m.run}</Button>} title={`${a.title} ?`} description={a.confirm} confirmLabel={m.run} onConfirm={() => run(a)} />
                ) : (
                  <Button variant="outline" size="sm" disabled={busy === a.id} onClick={() => void run(a)}>{a.icon}{m.run}</Button>
                )}
              </div>
            </div>
          ))}
        </SettingList>
      </Panel>
    </Columns>
  );
}
