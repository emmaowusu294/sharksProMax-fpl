import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#0C0918",
          surface: "#161027",
          raised: "#1D1735",
        },
        cyan: {
          DEFAULT: "#2EE9E2",
          dim: "#1FA9A6",
          glow: "#5FF8F2",
        },
        lavender: {
          DEFAULT: "#A78BFA",
          dim: "#8672C9",
          soft: "#C9BEEF",
        },
        ink: {
          DEFAULT: "#F5F3FB",
          muted: "#9A91B8",
          faint: "#6E6690",
        },
        line: "rgba(167, 139, 250, 0.14)",
        success: "#34E3AE",
        pending: "#F5C05A",
        danger: "#FF6B7E",
      },
      fontFamily: {
        display: ["var(--font-sora)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jbmono)", "monospace"],
      },
      maxWidth: {
        content: "1180px",
      },
      boxShadow: {
        glow: "0 0 40px -12px rgba(46, 233, 226, 0.35)",
        card: "0 1px 0 0 rgba(255,255,255,0.03) inset",
      },
      keyframes: {
        "fin-rise": {
          "0%": { transform: "translateY(6px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-400px 0" },
          "100%": { backgroundPosition: "400px 0" },
        },
        "scoreboard-fill": {
          "0%": { width: "0%" },
          "100%": { width: "100%" },
        },
      },
      animation: {
        "fin-rise": "fin-rise 0.5s cubic-bezier(0.16, 1, 0.3, 1) both",
        shimmer: "shimmer 1.6s linear infinite",
        "scoreboard-fill": "scoreboard-fill 1.1s cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
