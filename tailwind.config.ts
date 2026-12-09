import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#123C32",
        emerald: { DEFAULT: "#168B62", dark: "#0F6E4E" },
        mint: "#DDF3E9",
        paper: "#F8F8F5",
        charcoal: "#171B19",
        ink: "#202722",
        muted: "#737D76",
        lime: "#B8DDAE",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(18,60,50,.06), 0 8px 24px -12px rgba(18,60,50,.18)",
      },
    },
  },
  plugins: [],
};
export default config;
