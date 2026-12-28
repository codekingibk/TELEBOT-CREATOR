import type { Config } from "tailwindcss";

export default {
  content: ["./client/index.html", "./client/src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Ground: near-black workshop ink, five lightness points apart at most.
        ink: {
          950: "#0c0d0f",
          900: "#141619",
          850: "#1a1d21",
          800: "#21252a",
          700: "#2c3137",
          600: "#3a4047",
        },
        // Single accent: signal orange (buttons, links, one figure, focus).
        signal: {
          50: "#fff1e8",
          100: "#ffd9c2",
          200: "#ffb38c",
          300: "#ff925f",
          400: "#ff6a2a",
          500: "#f0561a",
          600: "#d14510",
          700: "#a6370d",
        },
        // Legacy token names kept as aliases so untouched surfaces inherit the new accent.
        mint: {
          100: "#ffd9c2",
          200: "#ffb38c",
          300: "#ff925f",
          400: "#ff6a2a",
          500: "#f0561a",
          600: "#d14510",
        },
        // Secondary tone: muted steel, never a second accent.
        sky: {
          300: "#c3ccd2",
          400: "#9aa6ae",
          500: "#7e8a92",
        },
        sand: {
          200: "#e3d3b8",
          300: "#d8c3a0",
          400: "#c9ad83",
        },
        // Warm neutral ink (bone) and neutral scale.
        white: "#f4f1ea",
        slate: {
          100: "#ece8e0",
          200: "#d8d3c8",
          300: "#bab4a8",
          400: "#a09a8e",
          500: "#928c80",
          600: "#77726a",
          700: "#5c5852",
          800: "#403d39",
          900: "#2a2825",
        },
      },
      fontFamily: {
        display: ["Archivo", "'Segoe UI'", "system-ui", "sans-serif"],
        sans: ["Archivo", "'Segoe UI'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "'Cascadia Mono'", "monospace"],
      },
      boxShadow: {
        glow: "0 0 0 0 transparent",
        card: "0 24px 60px -30px rgba(0, 0, 0, 0.85)",
        window: "0 48px 96px -44px rgba(0, 0, 0, 0.95), 0 10px 28px -16px rgba(0, 0, 0, 0.8)",
        pop: "0 28px 70px -24px rgba(0, 0, 0, 0.9)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "0.45" },
          "50%": { opacity: "1" },
        },
        blink: {
          "0%, 49%": { opacity: "1" },
          "50%, 100%": { opacity: "0" },
        },
        "spin-slow": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.36s cubic-bezier(0.16, 1, 0.3, 1) both",
        "pulse-soft": "pulse-soft 2.4s ease-in-out infinite",
        blink: "blink 1.1s step-end infinite",
        "spin-slow": "spin-slow 14s linear infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
