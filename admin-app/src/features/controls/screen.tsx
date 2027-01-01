"use client";

import { useState } from "react";
import { Gauge, LayoutGrid, Megaphone, Palette, Power, Save, Server, ToggleRight } from "lucide-react";
import { ConfirmAction } from "@/blocks/confirm-action";
import { Columns, Stack } from "@/blocks/layout";
import { Panel } from "@/blocks/panel";
import { Field, FieldGrid, FormActions, SettingList, SettingRow } from "@/blocks/setting-row";
import { ErrorState, LoadingBlock } from "@/blocks/states";
import { StatusBadge } from "@/blocks/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { api } from "@/core/api";
import { fmtNumber } from "@/core/format";
import { useMessages } from "@/core/i18n";
import { useLabels } from "@/core/labels";
import { messages } from "./messages";
import { act } from "@/core/notify";
import { useApi } from "@/core/use-api";
import type { Appearance, Banner, CatalogEntry, Config, Limits, Report } from "./types";
import "./controls.css";

export default function ControlsScreen() {
  const m = useMessages(messages);
  const cfg = useApi<Config>("admin/config");
  const rep = useApi<Report>("admin/server-report");
  if (cfg.loading || rep.loading) return <LoadingBlock rows={6} />;
  if (cfg.error || !cfg.data) return <ErrorState message={cfg.error?.message ?? m.configUnavailable} onRetry={cfg.refresh} />;
  if (rep.error || !rep.data) return <ErrorState message={rep.error?.message ?? m.reportUnavailable} onRetry={rep.refresh} />;
  const reload = () => { void cfg.refresh(); void rep.refresh(); };
  const { limits, platform, catalog, flags, todayServerAiCalls } = cfg.data;
  return (
    <Columns layout="two" className="controls-screen">
      <Stack>
        <PowerPanel report={rep.data} onChanged={reload} />
        <FlagsPanel flags={flags} onChanged={reload} />
        <CatalogPanel catalog={catalog} onChanged={reload} />
      </Stack>
      <Stack>
        <ServicesPanel report={rep.data} onChanged={reload} />
        <LimitsPanel key={JSON.stringify(limits)} limits={limits} todayCalls={todayServerAiCalls} onChanged={reload} />
        <BannerPanel key={JSON.stringify(platform.banner)} banner={platform.banner} onChanged={reload} />
        <AppearancePanel key={JSON.stringify(platform.appearance)} appearance={platform.appearance} onChanged={reload} />
      </Stack>
    </Columns>
  );
}

function PowerPanel({ report, onChanged }: { report: Report; onChanged: () => void }) {
  const m = useMessages(messages);
  const online = report.power.online;
  const toggle = async () => {
    if (await act(() => api.post("admin/power", { online: !online }), online ? m.wentOffline : m.wentOnline)) onChanged();
  };
  return (
    <Panel icon={Power} title={m.power} description={online ? m.powerOnline : report.power.message}>
      <div className="controls-power">
        <StatusBadge tone={online ? "ok" : "bad"}>{online ? m.online : m.offline}</StatusBadge>
        <ConfirmAction
          destructive={online}
          trigger={<Button variant={online ? "destructive" : "default"} size="sm"><Power data-icon="inline-start" /> {online ? m.takeOffline : m.bringOnline}</Button>}
          title={online ? m.offlineTitle : m.onlineTitle}
          description={online ? m.offlineDesc : m.onlineDesc}
          confirmLabel={online ? m.takeOffline : m.bringOnline}
          onConfirm={toggle}
        />
      </div>
    </Panel>
  );
}

function ServicesPanel({ report, onChanged }: { report: Report; onChanged: () => void }) {
  const m = useMessages(messages);
  const set = async (id: string, enabled: boolean, name: string) => {
    if (await act(() => api.post("admin/services", { service: id, enabled }), m.serviceToggled(name, enabled))) onChanged();
  };
  return (
    <Panel icon={Server} title={m.services} description={m.servicesHint}>
      <SettingList legend={m.services}>
        {report.services.map((s) => (
          <SettingRow key={s.id} htmlFor={`svc-${s.id}`} label={s.name} hint={s.desc}>
            <Switch id={`svc-${s.id}`} checked={s.enabled} onCheckedChange={(v) => void set(s.id, v, s.name)} aria-label={s.name} />
          </SettingRow>
        ))}
      </SettingList>
    </Panel>
  );
}

function FlagsPanel({ flags, onChanged }: { flags: Config["flags"]; onChanged: () => void }) {
  const m = useMessages(messages);
  const L = useLabels();
  const set = async (id: string, enabled: boolean, name: string) => {
    if (await act(() => api.post("admin/flags", { flag: id, enabled }), m.flagToggled(name, enabled))) onChanged();
  };
  return (
    <Panel icon={ToggleRight} title={m.flags} description={m.flagsHint}>
      <SettingList legend={m.flags}>
        {flags.map((f) => (
          <SettingRow key={f.id} htmlFor={`flag-${f.id}`} label={f.name} hint={<>{f.desc} <span className="controls-flag__page">· {L.pages[f.page] ?? f.page}</span></>}>
            <Switch id={`flag-${f.id}`} checked={f.enabled} onCheckedChange={(v) => void set(f.id, v, f.name)} aria-label={f.name} />
          </SettingRow>
        ))}
      </SettingList>
    </Panel>
  );
}

const LIMIT_KEYS: { key: keyof Limits; min: number }[] = [
  { key: "runRateLimit", min: 1 }, { key: "aiRateLimit", min: 1 }, { key: "sqlRateLimit", min: 5 }, { key: "aiDailyServerCap", min: 0 },
];

function LimitsPanel({ limits, todayCalls, onChanged }: { limits: Limits; todayCalls: number; onChanged: () => void }) {
  const m = useMessages(messages);
  const LIMIT_LABELS: Record<keyof Limits, string> = { runRateLimit: m.limRun, aiRateLimit: m.limAi, sqlRateLimit: m.limSql, aiDailyServerCap: m.limCap, runWindowMin: "", aiWindowMin: "" };
  const LIMIT_FIELDS = LIMIT_KEYS.map((f) => ({ ...f, label: LIMIT_LABELS[f.key] }));
  const [draft, setDraft] = useState<Limits>(limits);
  const dirty = LIMIT_FIELDS.some((f) => draft[f.key] !== limits[f.key]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act(() => api.post("admin/limits", draft), m.limitsSaved)) onChanged();
  };
  return (
    <Panel icon={Gauge} title={m.limits} description={m.aiCallsToday(fmtNumber(todayCalls))}>
      <form className="stack" onSubmit={save}>
        <FieldGrid>
          {LIMIT_FIELDS.map((f) => (
            <Field key={f.key} htmlFor={`lim-${f.key}`} label={f.label}>
              <Input id={`lim-${f.key}`} type="number" inputMode="numeric" min={f.min} value={draft[f.key]} onChange={(e) => setDraft({ ...draft, [f.key]: Number(e.target.value) })} />
            </Field>
          ))}
        </FieldGrid>
        <FormActions><Button type="submit" size="sm" disabled={!dirty}><Save data-icon="inline-start" /> {m.save}</Button></FormActions>
      </form>
    </Panel>
  );
}


function BannerPanel({ banner, onChanged }: { banner: Banner; onChanged: () => void }) {
  const m = useMessages(messages);
  const LEVELS = { info: m.levelInfo, warn: m.levelWarn, danger: m.levelDanger };
  const [draft, setDraft] = useState<Banner>(banner);
  const dirty = JSON.stringify(draft) !== JSON.stringify(banner);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act(() => api.post("admin/platform", { banner: draft }), m.bannerSaved)) onChanged();
  };
  return (
    <Panel icon={Megaphone} title={m.banner} description={m.bannerHint}>
      <form className="stack" onSubmit={save}>
        <SettingList legend={m.bannerLegend}>
          <SettingRow htmlFor="banner-on" label={m.showBanner}>
            <Switch id="banner-on" aria-label={m.showBanner} checked={draft.enabled} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} />
          </SettingRow>
        </SettingList>
        <Field htmlFor="banner-level" label={m.level}>
          <Select value={draft.level} onValueChange={(v) => setDraft({ ...draft, level: String(v) })} items={LEVELS}>
            <SelectTrigger id="banner-level" className="controls-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(LEVELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <Field htmlFor="banner-text" label={m.message}><Input id="banner-text" maxLength={260} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></Field>
        <FieldGrid>
          <Field htmlFor="banner-url" label={m.link}><Input id="banner-url" type="url" value={draft.linkUrl} onChange={(e) => setDraft({ ...draft, linkUrl: e.target.value })} /></Field>
          <Field htmlFor="banner-label" label={m.linkLabel}><Input id="banner-label" maxLength={48} value={draft.linkLabel} onChange={(e) => setDraft({ ...draft, linkLabel: e.target.value })} /></Field>
        </FieldGrid>
        <FormActions><Button type="submit" size="sm" disabled={!dirty}><Save data-icon="inline-start" /> {m.save}</Button></FormActions>
      </form>
    </Panel>
  );
}

const PALETTES = ["daylight", "cahier", "sage", "mist", "blush", "chalk", "honey", "lilac", "coral", "orchid", "latte", "mint", "cyberlight", "sunset", "obsidian", "carbon", "roast", "forest", "midnight", "dusk", "solar", "wine", "lagoon", "ember", "synthwave", "matcha", "cyber", "nordic"];
const MONO_FONTS = ["ibm-plex", "source-code", "fira-code", "jetbrains", "basically-a-mono", "intel-one-mono"];
const RADII = ["sharp", "compact", "soft", "round", "xl"];
const asItems = (list: string[]) => Object.fromEntries(list.map((v) => [v, v]));

function AppearancePanel({ appearance, onChanged }: { appearance: Appearance; onChanged: () => void }) {
  const m = useMessages(messages);
  const [draft, setDraft] = useState(appearance);
  const dirty = JSON.stringify(draft) !== JSON.stringify(appearance);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await act(() => api.post("admin/platform", { appearance: draft }), m.appearanceSaved)) onChanged();
  };
  const pick = (label: string, id: string, list: string[], key: "defaultPalette" | "defaultMonoFont" | "defaultRadius") => (
    <Field htmlFor={id} label={label}>
      <Select value={draft[key]} onValueChange={(v) => setDraft({ ...draft, [key]: String(v) })} items={asItems(list)}>
        <SelectTrigger id={id} className="controls-full"><SelectValue /></SelectTrigger>
        <SelectContent>{list.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
      </Select>
    </Field>
  );
  return (
    <Panel icon={Palette} title={m.appearance} description={m.appearanceHint}>
      <form className="stack" onSubmit={save}>
        <FieldGrid columns={3}>
          {pick(m.palette, "ap-palette", PALETTES, "defaultPalette")}
          {pick(m.monoFont, "ap-mono", MONO_FONTS, "defaultMonoFont")}
          {pick(m.radius, "ap-radius", RADII, "defaultRadius")}
        </FieldGrid>
        <SettingList legend={m.applyLegend}>
          <SettingRow htmlFor="ap-enforce" label={m.enforce} hint={m.enforceHint}>
            <Switch id="ap-enforce" aria-label={m.enforceAria} checked={draft.enforceGlobal} onCheckedChange={(v) => setDraft({ ...draft, enforceGlobal: v })} />
          </SettingRow>
        </SettingList>
        <FormActions><Button type="submit" size="sm" disabled={!dirty}><Save data-icon="inline-start" /> {m.save}</Button></FormActions>
      </form>
    </Panel>
  );
}


function CatalogPanel({ catalog, onChanged }: { catalog: CatalogEntry[]; onChanged: () => void }) {
  const m = useMessages(messages);
  const STATUS_ITEMS = { default: m.stDefault, active: m.stActive, soon: m.stSoon, hidden: m.stHidden };
  const set = async (c: CatalogEntry, status: string) => {
    if (await act(() => api.post("admin/platform", { catalog: { [c.id]: status } }), `${c.title} : ${STATUS_ITEMS[status as keyof typeof STATUS_ITEMS] ?? status}`)) onChanged();
  };
  return (
    <Panel icon={LayoutGrid} title={m.catalog} description={m.catalogHint}>
      <SettingList legend={m.catalogLegend}>
        {catalog.map((c) => (
          <SettingRow key={c.id} htmlFor={`cat-${c.id}`} label={c.title} hint={m.defaultIs(STATUS_ITEMS[c.defaultStatus as keyof typeof STATUS_ITEMS] ?? c.defaultStatus)}>
            <span className="controls-catalog__status">
              {c.overridden ? <StatusBadge tone="info">{m.modified}</StatusBadge> : null}
              <Select value={c.overridden ? c.effectiveStatus : "default"} onValueChange={(v) => void set(c, String(v))} items={STATUS_ITEMS}>
                <SelectTrigger id={`cat-${c.id}`} size="sm" className="controls-catalog__select"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(STATUS_ITEMS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </span>
          </SettingRow>
        ))}
      </SettingList>
    </Panel>
  );
}
