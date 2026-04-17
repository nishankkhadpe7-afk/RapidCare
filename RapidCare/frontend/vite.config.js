import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), "");

    return {
        root: frontendRoot,
        plugins: [react()],
        define: {
            __SUPABASE_URL__: JSON.stringify(env.VITE_SUPABASE_URL || env.SUPABASE_URL || ""),
            __SUPABASE_KEY__: JSON.stringify(env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_KEY || env.SUPABASE_ANON_KEY || ""),
            __API_BASE_URL__: JSON.stringify(env.VITE_API_BASE_URL || env.API_BASE_URL || "/api"),
        },
        resolve: {
            alias: {
                "@": "/src",
            },
        },
        server: {
            host: "0.0.0.0",
            port: 3001,
            proxy: {
                "/api": {
                    target: env.VITE_LOCAL_API_TARGET || "http://localhost:8001",
                    changeOrigin: true,
                },
                "/records": {
                    target: env.VITE_LOCAL_API_TARGET || "http://localhost:8001",
                    changeOrigin: true,
                },
                "/ws": {
                    target: env.VITE_LOCAL_API_TARGET || "http://localhost:8001",
                    ws: true,
                    changeOrigin: true,
                },
            },
        },
    };
});
