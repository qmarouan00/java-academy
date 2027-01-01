"use client";

import { useState } from "react";
import { BellRing, CircleCheck, Gauge, Save, Send, Webhook } from "lucide-react";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { Field, FormActions, SettingList, SettingRow } from "@/blocks/setting-row";
import { ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { api } from "@/core/api";
import { useMessages } from "@/core/i18n";
import { SEVERITY_TONE, useLabels } from "@/core/labels";
import { messages } from "./messages";
import { act } from "@/core/notify";
import { invalidateQueries } from "@/core/query";
import { useApi } from "@/core/use-api";
import type { AlertsConfig, AlertsResponse } from "./types";
import "./alerts.css";


export default function AlertsScreen() {
  const m = useMessages(messages);
  const L = useLabels();
  const { data, error, loading, refresh } = useApi<AlertsResponse>("admin/alerts", { refreshMs: 30000 });
  if (loading) return <LoadingBlock rows={5} />;
  if (error || !data) return <ErrorState message={error?.message ?? m.unavailable} onRetry={refresh} />;
  return (
    <Stack className="alerts-screen">
      <Panel icon={BellRing} title={m.active} description={data.count ? m.inProgress(data.count) : m.none}>
        {data.alerts.length === 0 ? (
          <p className="alerts-ok"><CircleCheck className="alerts-ok__icon" aria-hidden /> {m.allGood}</p>
        ) : (
          <ul className="alerts-list">
            {data.alerts.map((a) => (
              <li key={a.id} className="alerts-item">
                <div className="alerts-item__head">
                  <StatusBadge tone={SEVERITY_TONE[a.severity] ?? "neutral"}>{L.severity[a.severity] ?? a.severity}</StatusBadge>
                  <strong className="alerts-item__title">{a.title}</strong>
                  {a.metric ? <span className="alerts-item__metric">{a.metric}</span> : null}
                </div>
                <p className="alerts-item__detail">{a.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <ConfigForm key={JSON.stringify(data.config)} config={data.config} />
    </Stack>
  );
}

function ConfigForm({ config }: { config: AlertsConfig }) {
  const m = useMessages(messages);
  const [draft, setDraft] = useState(config);
  const THRESHOLDS: { key: keyof AlertsConfig["thresholds"]; label: string; hint: string; min: number; max: number; unit: string }[] = [
    { key: "errorRate5xxPct", label: m.t5xx, hint: m.t5xxHint, min: 1, max: 100, unit: "%" },
    { key: "ramPct", label: m.tRam, hint: m.tRamHint, min: 40, max: 99, unit: "%" },
    { key: "mysqlFailPct", label: m.tMysql, hint: m.tMysqlHint, min: 5, max: 100, unit: "%" },
    { key: "failedOtp24h", label: m.tOtp, hint: m.tOtpHint, min: 3, max: 500, unit: "" },
    { key: "storageMb", label: m.tStorage, hint: m.tStorageHint, min: 50, max: 5000, unit: m.mb },
  ];
  const [testing, setTesting] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(config);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await act(() => api.post("admin/alerts-config", { enabled: draft.enabled, webhookUrl: draft.webhookUrl, cooldownMin: draft.cooldownMin, thresholds: draft.thresholds }), m.saved);
    if (res) invalidateQueries("admin/alerts");
  };
  const test = async () => {
    setTesting(true);
    await act(() => api.post("admin/alerts-test"), m.testSent);
    setTesting(false);
  };
  return (
    <form className="alerts-config" onSubmit={save}>
      <Stack>
        <Columns layout="two">
          <Panel icon={Webhook} title={m.notification} description={m.notificationHint}>
            <div className="stack">
              <SettingList legend={m.sending}>
                <SettingRow htmlFor="alerts-on" label={m.sendCritical}>
                  <Switch id="alerts-on" aria-label={m.sendCritical} checked={draft.enabled} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} />
                </SettingRow>
              </SettingList>
              <Field htmlFor="alerts-url" label={m.webhookUrl}>
                <div className="alerts-webhook">
                  <Input id="alerts-url" type="url" placeholder="https://…" value={draft.webhookUrl} onChange={(e) => setDraft({ ...draft, webhookUrl: e.target.value })} />
                  <Button type="button" variant="outline" onClick={() => void test()} disabled={testing || !config.hasWebhook || dirty} title={dirty ? m.saveFirst : undefined}><Send data-icon="inline-start" /> {m.test}</Button>
                </div>
              </Field>
              <SettingList legend={m.frequency}>
                <SettingRow htmlFor="alerts-cooldown" label={m.cooldown} unit="min">
                  <Input id="alerts-cooldown" type="number" min={5} max={1440} className="alerts-number" value={draft.cooldownMin} onChange={(e) => setDraft({ ...draft, cooldownMin: Number(e.target.value) })} />
                </SettingRow>
              </SettingList>
            </div>
          </Panel>
          <Panel icon={Gauge} title={m.thresholds} description={m.thresholdsHint}>
            <SettingList legend={m.thresholds}>
              {THRESHOLDS.map((t) => (
                <SettingRow key={t.key} htmlFor={`th-${t.key}`} label={t.label} hint={t.hint} unit={t.unit}>
                  <Input id={`th-${t.key}`} type="number" min={t.min} max={t.max} className="alerts-number" value={draft.thresholds[t.key]} onChange={(e) => setDraft({ ...draft, thresholds: { ...draft.thresholds, [t.key]: Number(e.target.value) } })} />
                </SettingRow>
              ))}
            </SettingList>
          </Panel>
        </Columns>
        <FormActions><Button type="submit" disabled={!dirty}><Save data-icon="inline-start" /> {m.saveAlerts}</Button></FormActions>
      </Stack>
    </form>
  );
}
