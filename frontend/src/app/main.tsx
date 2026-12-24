import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import { ThemeProvider } from "../context/ThemeContext";
import { AuthProvider } from "../context/AuthContext";
import "../assets/styles/global.css";

declare const __APP_BUILD_ID__: string;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutes stale time
    },
  },
});

if (typeof window !== "undefined") {
  // When the backend restarts with a new build, clear React Query cache and refetch active reports
  window.addEventListener("server:build-changed", () => {
    queryClient.clear();
    queryClient.invalidateQueries();
  });

  const currentBuildId = typeof __APP_BUILD_ID__ !== "undefined" ? __APP_BUILD_ID__ : "";
  const checkFrontendBuild = async () => {
    if (!currentBuildId || import.meta.env.DEV) return;
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.buildId && data.buildId !== currentBuildId) {
        const reloadKey = `reloaded_build_${data.buildId}`;
        if (sessionStorage.getItem(reloadKey)) return;
        sessionStorage.setItem(reloadKey, "1");
        queryClient.clear();
        if ("caches" in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((k) => window.caches.delete(k)));
        }
        window.location.reload();
      }
    } catch {
      // Ignore transient network errors during version check
    }
  };

  void checkFrontendBuild();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void checkFrontendBuild();
    }
  });
  window.setInterval(checkFrontendBuild, 2 * 60 * 1000);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>
);
