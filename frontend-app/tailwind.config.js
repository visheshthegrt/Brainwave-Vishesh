/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      boxShadow: {
        'glow-cyan': '0 0 18px rgba(0, 240, 255, 0.35)',
        'glow-red': '0 0 18px rgba(239, 68, 68, 0.45)',
      },
    },
  },
  plugins: [],
};
