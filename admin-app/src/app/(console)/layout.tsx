import { AppSidebar } from "@/shell/app-sidebar";
import { CommandPalette } from "@/shell/command-palette";
import { Topbar } from "@/shell/topbar";
import { Warmup } from "@/shell/warmup";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="app-inset">
        <Topbar />
        {/* SidebarInset already renders the single <main> landmark, so this wrapper is a div. */}
        <div className="app-main">
          {/* .page-content: capped width + the named container (@container/main) every layout block responds to. */}
          <div className="page-content">{children}</div>
        </div>
      </SidebarInset>
      <CommandPalette />
      <Warmup />
    </SidebarProvider>
  );
}
