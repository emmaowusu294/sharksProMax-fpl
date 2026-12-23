import type { Config } from "tailwindcss";

// One job for each colour:
// purple = the brand, green = the leader, pink = points taken off, cyan = you.
// White and pale lilac sit behind the lists.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        purple: { DEFAULT: "#2a0c66", dark: "#1a0647", soft: "#5f4a8c" },
        green: { DEFAULT: "#7cf043" },
        // The dark pink is for text and warnings.
        pink: { DEFAULT: "#ff4f9a", dark: "#b80056" },
        cyan: { DEFAULT: "#35e3f7", pale: "#d3f7fd" },
        lilac: { DEFAULT: "#f4f0fd", deep: "#e4d9fa" },
        line: "#ddd2f4",
      },
    },
  },
  plugins: [],
};

export default config;
