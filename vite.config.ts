import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// Lovable runs its preview on port 8080; keep the same defaults locally.
export default defineConfig({
  server: { host: "::", port: 8080 },
  plugins: [react()],
  build: {
    rollupOptions: { output: { manualChunks: { three: ["three"] } } },
    chunkSizeWarningLimit: 800,
  },
});
