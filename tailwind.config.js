/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          black: "#111111",
          dark: "#1A1A1A",
          gold: "#EAD32D",
          goldHover: "#D6BF22",
          yellow: "#ECD52F",
          red: "#DC2626",
          redHover: "#B91C1C",
          white: "#FFFFFF",
          surface: "#F9FAFB",
          border: "#E5E7EB",
          gray: "#6B7280",
          lightGray: "#F3F4F6",
        },
      },
    },
  },
  plugins: [],
};
