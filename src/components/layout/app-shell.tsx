import { useState, type ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { AssistantWidget } from "@/components/assistant/assistant-widget";
import { GuideProvider } from "@/components/guide/guide-provider";

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <GuideProvider>
      <div className="h-dvh w-full overflow-hidden flex bg-background">
        {/* Sidebar (Independent fixed container) */}
        <Sidebar open={open} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

        {/* Main Content Area (Independent scrollable view) */}
        <div className="flex-1 flex flex-col min-w-0 h-dvh overflow-hidden">
          <Topbar
            onToggleSidebar={() => {
              if (typeof window !== "undefined" && window.innerWidth < 768) {
                setMobileOpen((m) => !m);
              } else {
                setOpen((o) => !o);
              }
            }}
          />
          {/* pb-20 on phones: room under the last section for the floating assistant button. */}
          <main className="flex-1 overflow-y-auto p-4 pb-20 md:p-6 lg:p-8 scrollbar-thin">
            {children}
          </main>
        </div>

        <AssistantWidget />
      </div>
    </GuideProvider>
  );
}
