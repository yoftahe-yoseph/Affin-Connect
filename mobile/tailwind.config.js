/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        affin: {
          canvas: '#F3F6F4',
          surface: '#FCFDFC',
          ink: '#0E2421',
          muted: '#4A635E',
          border: '#D2E0DC',
          teal: '#0F4C44',
          emerald: '#047857',
          emeraldBright: '#00D68F',
          mintTint: '#E6F2EE',
          honey: '#D97706',
          honeyTint: '#FEF3C7',
          terracotta: '#C2410C',
          terracottaTint: '#FFEDD5',
          darkCanvas: '#031719',
          darkSurface: '#092825',
        },
      },
    },
  },
  plugins: [],
};
