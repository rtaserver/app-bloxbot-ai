import { useEffect, useRef } from "react";

import Chat from "@/components/Chat";
import ErrorBoundary from "@/components/ErrorBoundary";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { useStarCalloutForReturningUsers } from "@/hooks/useStarCalloutForReturningUsers";
import { useUpdater } from "@/hooks/useUpdater";
import { useLanguage } from "@/lib/i18n";
import { ActiveSessionProvider } from "@/providers/ActiveSessionProvider";
import { ExplorerReferenceProvider } from "@/providers/ExplorerReferenceProvider";
import { OpenCodeClientProvider } from "@/providers/OpenCodeClientProvider";
import { PreferencesProvider } from "@/providers/PreferencesProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import { StudioTargetProvider } from "@/providers/StudioTargetProvider";

function AppInner() {
  useUpdater();
  useStarCalloutForReturningUsers();

  return (
    <main className="flex h-full flex-col overflow-hidden">
      <div
        id="titlebar-actions"
        className="app-titlebar flex h-9 shrink-0 items-center justify-end gap-1 bg-sidebar px-2"
      />
      <ErrorBoundary>
        <Chat />
      </ErrorBoundary>
      <Toaster />
    </main>
  );
}

function App() {
  const activeSessionIdRef = useRef<string | null>(null);
  // Remount the UI when the language changes, so every label is redrawn in it.
  const language = useLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <QueryProvider>
      <ThemeProvider>
        <OpenCodeClientProvider activeSessionIdRef={activeSessionIdRef}>
          <ActiveSessionProvider activeSessionIdRef={activeSessionIdRef}>
            <PreferencesProvider>
              <StudioTargetProvider>
                <ExplorerReferenceProvider>
                  <AppInner key={language} />
                </ExplorerReferenceProvider>
              </StudioTargetProvider>
            </PreferencesProvider>
          </ActiveSessionProvider>
        </OpenCodeClientProvider>
      </ThemeProvider>
    </QueryProvider>
  );
}

export default App;
