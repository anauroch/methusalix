import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: {
    extend: {
      fontFamily: { sans: ["Geist", "system-ui", "sans-serif"], mono: ['"Geist Mono"', "ui-monospace", "monospace"] },
      colors: { pointer: "#ff4f00" },
    },
  },
  plugins: [],
} satisfies Config;
