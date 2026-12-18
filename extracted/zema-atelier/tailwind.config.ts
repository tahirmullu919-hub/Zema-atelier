import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: "#FAF7F2",
        linen: "#F3EDE2",
        sand: "#E6DDD0",
        charcoal: "#1F1D1A",
        slatewarm: "#5C564E",
        muted: "#8C8377",
        gold: {
          DEFAULT: "#B8862D",
          light: "#D9AE59",
          dark: "#8F651D",
          soft: "#F7EFE0",
        },
        emerald: {
          DEFAULT: "#1B5E4B",
          light: "#277D65",
          dark: "#134436",
          soft: "#E7F2EE",
        },
        crimson: {
          DEFAULT: "#A63A3A",
          soft: "#FBEAEA",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-ethiopic)", "system-ui", "sans-serif"],
        serif: ["var(--font-playfair)", "var(--font-ethiopic)", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
