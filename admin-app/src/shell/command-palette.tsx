"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Languages, LogOut, Moon, MessageSquareText, RefreshCw, User } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { invalidateQueries, peekQuery } from "@/core/query";
import { canSee, resetSession, useSession } from "@/core/use-session";
import { setLocale, tr, useLocale, useMessages } from "@/core/i18n";
import { features } from "@/features/registry";
import { shellMessages } from "./messages";

type UserRow = { email: string };
type ReviewRow = { id: string; message: string; email: string };

/** Ctrl/⌘ K: jump to any screen, run a global action, or find a user / review. */
export function CommandPalette() {
  const router = useRouter();
  const session = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const m = useMessages(shellMessages);
  const locale = useLocale();

  useEffect(() => {
    const toggle = () => setOpen((o) => !o);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("admin:palette", toggle);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("admin:palette", toggle);
    };
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  // Data for search is read from the shared cache (no extra requests).
  const users = useMemo(() => (open ? peekQuery<{ users: UserRow[] }>("admin/users")?.users.slice(0, 300) ?? [] : []), [open]);
  const reviews = useMemo(() => (open ? peekQuery<{ reviews: ReviewRow[] }>("admin/reviews")?.reviews.slice(0, 300) ?? [] : []), [open]);

  async function logout() {
    setOpen(false);
    await fetch("/api/session", { method: "DELETE" });
    resetSession();
    toast.success(m.signedOut);
    router.replace("/login");
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title={m.paletteTitle} description={m.paletteDescription}>
      <Command>
      <CommandInput placeholder={m.palettePlaceholder} />
      <CommandList>
        <CommandEmpty>{m.noResults}</CommandEmpty>
        <CommandGroup heading={m.goTo}>
          {features.filter((f) => canSee(f.permission, session)).map((f) => (
            <CommandItem key={f.id} value={`${f.title.fr} ${f.title.en} ${f.keywords?.join(" ") ?? ""}`} onSelect={() => go(`/${f.id}`)}>
              <f.icon /> {tr(f.title, locale)}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading={m.actions}>
          <CommandItem value="actualiser tout rafraîchir refresh" onSelect={() => { setOpen(false); invalidateQueries(""); }}>
            <RefreshCw /> {m.refreshAll}
          </CommandItem>
          <CommandItem value="thème clair sombre theme dark light" onSelect={() => { setOpen(false); setTheme(resolvedTheme === "dark" ? "light" : "dark"); }}>
            <Moon /> {m.toggleTheme}
          </CommandItem>
          <CommandItem value="langue language english français" onSelect={() => { setOpen(false); setLocale(locale === "fr" ? "en" : "fr"); }}>
            <Languages /> {m.switchLanguage}
          </CommandItem>
          <CommandItem value="déconnexion se déconnecter quitter logout sign out" onSelect={() => void logout()}>
            <LogOut /> {m.signOut}
          </CommandItem>
        </CommandGroup>
        {users.length ? (
          <CommandGroup heading={m.users}>
            {users.map((u) => (
              <CommandItem key={u.email} value={`utilisateur ${u.email}`} onSelect={() => go(`/users?q=${encodeURIComponent(u.email)}`)}>
                <User /> {u.email}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {reviews.length ? (
          <CommandGroup heading={m.reviews}>
            {reviews.map((r) => (
              <CommandItem key={r.id} value={`avis ${r.message} ${r.email}`} onSelect={() => go(`/reviews?q=${encodeURIComponent(r.message.slice(0, 40))}`)}>
                <MessageSquareText /> <span className="palette-item__text">{r.message}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
