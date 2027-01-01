"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useMessages } from "@/core/i18n";
import { shellMessages } from "./messages";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const m = useMessages(shellMessages);
  const dark = resolvedTheme === "dark";
  return (
    <Button variant="ghost" size="icon" aria-label={m.theme} onClick={() => setTheme(dark ? "light" : "dark")}>
      <Sun className="theme-toggle__sun" aria-hidden />
      <Moon className="theme-toggle__moon" aria-hidden />
    </Button>
  );
}
