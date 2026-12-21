import { useEffect, useState } from "react";
import "./styles/app.css";
import { StoreProvider, useStore } from "./core/store";
import { SideNav, type Page } from "./views/SideNav";
import { detectTools, openExternal } from "./core/api";
import { TOOLS } from "./core/tools";
import { Dashboard } from "./views/pages/Dashboard";
import { PlaybooksPage } from "./views/pages/PlaybooksPage";
import { ChangesPage } from "./views/pages/ChangesPage";
import { CompliancePage } from "./views/pages/CompliancePage";
import { ToolkitPage } from "./views/pages/ToolkitPage";
import { ScopePage } from "./views/pages/ScopePage";
import { FindingsPage } from "./views/pages/FindingsPage";
import { KnowledgePage } from "./views/pages/KnowledgePage";
import { SettingsPage } from "./views/pages/SettingsPage";

function Router() {
  const [page, setPage] = useState<Page>("dashboard");
  const { setToolStatus } = useStore();

  useEffect(() => {
    detectTools(TOOLS.map((t) => t.id)).then(setToolStatus).catch(() => {});
  }, [setToolStatus]);

  // Anchors can't reach the system browser from inside the Tauri webview,
  // so intercept external links app-wide and route them through the opener.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      const href = a?.getAttribute("href");
      if (href && /^https?:\/\//i.test(href)) {
        e.preventDefault();
        openExternal(href);
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <div className="shell">
      <SideNav page={page} onNav={setPage} />
      {page === "dashboard" && <Dashboard onNav={setPage} />}
      {page === "playbooks" && <PlaybooksPage />}
      {(page === "recon" || page === "web" || page === "cracking" || page === "traffic") && (
        <ToolkitPage key={page} domain={page} />
      )}
      {page === "scope" && <ScopePage />}
      {page === "findings" && <FindingsPage />}
      {page === "changes" && <ChangesPage />}
      {page === "compliance" && <CompliancePage />}
      {page === "knowledge" && <KnowledgePage />}
      {page === "settings" && <SettingsPage />}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Router />
    </StoreProvider>
  );
}
