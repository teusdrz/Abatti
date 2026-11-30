import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0B0B0B", soft: "#1A1A1A" },
        paper: "#FFFFFF",
        mist: "#F6F6F4",
        line: "#E8E8E5",
        muted: "#8A8A86",
        alert: "#9E2A2B",
        warn: "#8A6A1F",
        ok: "#2F5D46",
      },
      fontFamily: {
        sans: ['"Jost Variable"', "Jost", "system-ui", "sans-serif"],
        serif: ['"Cormorant Garamond"', "Georgia", "serif"],
      },
      letterSpacing: { widest2: "0.28em" },
      boxShadow: {
        soft: "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px -12px rgba(0,0,0,0.10)",
        lift: "0 2px 4px rgba(0,0,0,0.04), 0 20px 40px -20px rgba(0,0,0,0.25)",
      },
      borderRadius: { xl2: "1.25rem" },
    },
  },
  plugins: [],
} satisfies Config;
