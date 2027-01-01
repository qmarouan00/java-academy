"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetSession } from "@/core/use-session";
import { LOCALES, setLocale, useLocale, useMessages, type Locale } from "@/core/i18n";
import { messages } from "./messages";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Target = { id: string; label: string };

export function LoginForm() {
  const m = useMessages(messages);
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const [targets, setTargets] = useState<Target[]>([]);
  const [target, setTarget] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [unreachable, setUnreachable] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { targets: Target[]; target: string }) => {
        setTargets(d.targets);
        setTarget(d.target);
      })
      .catch(() => setUnreachable(true));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password, target }),
    }).catch(() => null);
    const data = res ? ((await res.json().catch(() => ({}))) as { error?: string }) : { error: m.offline };
    if (res?.ok) {
      const next = params.get("next");
      resetSession();
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } else {
      setError(data.error ?? m.refused);
      setBusy(false);
    }
  }

  return (
    <Card className="login-card">
      <CardHeader>
        <CardTitle className="login-card__title">Learn Academy Admin</CardTitle>
        <CardDescription>{m.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="login-form" noValidate>
          {targets.length > 1 ? (
            <div className="login-form__field">
              <Label htmlFor="target">{m.target}</Label>
              <Select value={target} onValueChange={(v) => setTarget(String(v))} items={Object.fromEntries(targets.map((t) => [t.id, t.label]))}>
                <SelectTrigger id="target" className="login-form__control"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {targets.map((t) => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="login-form__field">
            <Label htmlFor="username">{m.username}</Label>
            <Input id="username" autoComplete="username" autoFocus required value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div className="login-form__field">
            <Label htmlFor="password">{m.password}</Label>
            <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error || unreachable ? <p role="alert" className="login-form__error">{error || m.unreachable}</p> : null}
          <Button type="submit" className="login-form__control" disabled={busy || !username || !password}>
            {busy ? m.signingIn : m.signIn}
          </Button>
        </form>
        <div className="login-language" role="group" aria-label={m.language}>
          {(Object.keys(LOCALES) as Locale[]).map((l) => (
            <Button key={l} type="button" variant="ghost" size="sm" className="login-language__option" aria-pressed={locale === l} lang={l} onClick={() => setLocale(l)}>
              {LOCALES[l]}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
