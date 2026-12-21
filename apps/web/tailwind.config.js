/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Rivaro brand — electric blue on deep navy/black.
        brand: {
          50: '#e6f7ff',
          100: '#b8ecff',
          200: '#7fdcff',
          300: '#38c6ff',
          400: '#00b4ff',
          500: '#009bef',
          600: '#007ccc',
          700: '#005fa3',
          800: '#00447a',
          900: '#002c52',
        },
        cyan: {
          glow: '#22d3ee',
        },
        ink: {
          950: '#05070d',
          900: '#0a0e17',
          800: '#111726',
          700: '#1b2335',
          600: '#283044',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px -8px rgba(0, 180, 255, 0.45)',
        'glow-sm': '0 0 20px -6px rgba(0, 180, 255, 0.5)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #00b4ff 0%, #22d3ee 100%)',
      },
    },
  },
  plugins: [],
};
