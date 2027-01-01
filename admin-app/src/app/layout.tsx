import type { Metadata } from "next";
import localFont from "next/font/local";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const display = localFont({
  src: [
    { path: "../fonts/NewBlack-Regular.woff2", weight: "400" },
    { path: "../fonts/NewBlack-SemiBold.woff2", weight: "600" },
  ],
  variable: "--font-display",
  fallback: ["Georgia", "serif"],
});

const body = localFont({
  src: [
    { path: "../fonts/google-sans-flex-latin.woff2", weight: "100 1000" },
  ],
  variable: "--font-body",
  fallback: ["system-ui", "sans-serif"],
});

const code = localFont({
  src: [
    { path: "../fonts/ibm-plex-mono-400.woff2", weight: "400" },
    { path: "../fonts/ibm-plex-mono-500.woff2", weight: "500" },
  ],
  variable: "--font-code",
  fallback: ["ui-monospace", "monospace"],
});

export const metadata: Metadata = {
  title: { default: "Console", template: "%s · Learn Academy Admin" },
  description: "Console d'administration locale de Learn Academy.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${display.variable} ${body.variable} ${code.variable} h-full`}>
      <body className="app-body">
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
