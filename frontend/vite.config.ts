import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = (env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "");
  const appBuildId = Date.now().toString(36);

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(appBuildId),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "emit-version-json",
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "version.json",
            source: JSON.stringify({ buildId: appBuildId }),
          });
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        output: {
          minify:
            mode === "production"
              ? { compress: { dropConsole: true, dropDebugger: true } }
              : undefined,
          manualChunks(id) {
            if (id.includes("node_modules/exceljs") || id.includes("node_modules/file-saver")) {
              return "exceljs";
            }
            if (id.includes("node_modules/ag-grid-community") || id.includes("node_modules/ag-grid-react")) {
              return "ag-grid";
            }
            if (
              id.includes("node_modules/react/") ||
              id.includes("node_modules/react-dom/") ||
              id.includes("node_modules/react-router-dom/") ||
              id.includes("node_modules/@tanstack/react-query")
            ) {
              return "react-vendor";
            }
            if (
              id.includes("node_modules/lucide-react") ||
              id.includes("node_modules/react-select") ||
              id.includes("node_modules/react-day-picker") ||
              id.includes("node_modules/date-fns")
            ) {
              return "ui-vendor";
            }
          },
        },
      },
    },
    server: {
      proxy: {
        "/api": {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
