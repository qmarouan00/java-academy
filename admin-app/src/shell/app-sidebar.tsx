"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronsUpDown, Languages, LogOut } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "./theme-toggle";
import "./shell.css";
import { features } from "@/features/registry";
import { prefetchQuery } from "@/core/query";
import { useFilterSearch } from "@/core/filters";
import { LOCALES, setLocale, tr, useLocale, useMessages, type Locale } from "@/core/i18n";
import { shellMessages } from "./messages";
import { canSee, resetSession, useSession } from "@/core/use-session";

export function AppSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const role = session?.user?.role;
  const visible = features.filter((f) => canSee(f.permission, session));
  const m = useMessages(shellMessages);
  const locale = useLocale();
  const filterSearch = useFilterSearch();
  // Screens that honour the global filters keep the current period when you navigate to them.
  const hrefOf = (f: (typeof features)[number]) => (f.filters?.length && filterSearch ? `/${f.id}?${filterSearch}` : `/${f.id}`);

  async function logout() {
    await fetch("/api/session", { method: "DELETE" });
    resetSession();
    toast.success(m.signedOut);
    router.replace("/login");
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="sidebar-brand">
          <span className="sidebar-brand__mark" aria-hidden>L</span>
          <div className="sidebar-brand__text">
            <div className="sidebar-brand__name">Learn Academy</div>
            <div className="sidebar-brand__target">Console · {session?.target ?? "…"}</div>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {visible.map((f) => (
                <SidebarMenuItem key={f.id}>
                  <SidebarMenuButton
                    tooltip={tr(f.title, locale)}
                    isActive={pathname === `/${f.id}`}
                    onPointerEnter={() => { f.preload?.(); f.prefetch?.forEach((p) => prefetchQuery(p)); }}
                    render={<Link href={hrefOf(f)} />}
                  >
                    <f.icon />
                    <span>{tr(f.title, locale)}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="sidebar-user">
          <DropdownMenu>
            <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="sidebar-user__trigger" />}>
              <span className="sidebar-user__avatar">{session?.user?.username?.[0] ?? "?"}</span>
              <span className="sidebar-user__text">
                <span className="sidebar-user__name">{session?.user?.username ?? "…"}</span>
                <span className="sidebar-user__role">{role === "admin" ? m.admin : role === "moderator" ? m.moderator : ""}</span>
              </span>
              <ChevronsUpDown className="sidebar-user__chevron" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="sidebar-user__menu">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{m.signedInAs(session?.user?.username ?? "")}</DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel className="sidebar-user__section"><Languages className="sidebar-user__section-icon" aria-hidden /> {m.language}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={locale} onValueChange={(v) => setLocale(v as Locale)}>
                  {(Object.keys(LOCALES) as Locale[]).map((l) => <DropdownMenuRadioItem key={l} value={l}>{LOCALES[l]}</DropdownMenuRadioItem>)}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => void logout()}>
                <LogOut /> {m.signOut}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ThemeToggle />
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
