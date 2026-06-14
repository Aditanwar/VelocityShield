/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        border: "rgba(255, 255, 255, 0.08)",
        background: {
          DEFAULT: "#09090b", // zinc-950
          light: "#f4f4f5" // zinc-100
        },
        card: {
          DEFAULT: "rgba(15, 15, 20, 0.6)",
          light: "rgba(255, 255, 255, 0.8)"
        },
        primary: {
          DEFAULT: "#3b82f6", // blue-500
          glow: "#3b82f640"
        },
        success: {
          DEFAULT: "#10b981", // emerald-500
          glow: "#10b98140"
        },
        warning: {
          DEFAULT: "#f59e0b", // amber-500
          glow: "#f59e0b40"
        },
        error: {
          DEFAULT: "#ef4444", // red-500
          glow: "#ef444440"
        },
        accent: {
          DEFAULT: "#8b5cf6", // violet-500
          glow: "#8b5cf640"
        }
      },
      backdropBlur: {
        xs: "2px"
      }
    },
  },
  plugins: [],
}
