import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { componentTagger } from "lovable-tagger";

// Same defaults as a Lovable-generated project: port 8080, and the
// lovable-tagger plugin in development so Lovable's visual editor can map
// elements back to source. Production builds are unaffected.
export default defineConfig(({ mode }) => ({
  server: { host: "::", port: 8080 },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  build: {
    rollupOptions: { output: { manualChunks: { three: ["three"] } } },
    chunkSizeWarningLimit: 800,
  },
}));
