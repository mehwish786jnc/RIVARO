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
        // Cinematic steel-blue — used on the public landing page.
        steel: {
          50: '#eef4fa',
          100: '#d6e3f0',
          200: '#adc6e0',
          300: '#7fa6cb',
          400: '#5886b4',
          500: '#3a7aad',
          600: '#2c5c88',
          700: '#244a6e',
          800: '#1d3a56',
          900: '#152a3f',
        },
        ink: {
          950: '#04070f',
          900: '#090f1b',
          800: '#111726',
          700: '#1b2335',
          600: '#283044',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px -8px rgba(0, 180, 255, 0.45)',
        'glow-sm': '0 0 20px -6px rgba(0, 180, 255, 0.5)',
        'glow-lg': '0 0 80px -10px rgba(0, 180, 255, 0.55)',
        'steel-glow': '0 0 60px -12px rgba(44, 92, 136, 0.65)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #00b4ff 0%, #22d3ee 100%)',
        'steel-gradient': 'linear-gradient(135deg, #2c5c88 0%, #5886b4 100%)',
        'grid-faint':
          'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
      },
      backgroundSize: {
        grid: '44px 44px',
        shimmer: '200% 100%',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translate(0px, 0px)' },
          '50%': { transform: 'translate(10px, -20px)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.45', transform: 'scale(1)' },
          '50%': { opacity: '0.8', transform: 'scale(1.08)' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        shimmer: 'shimmer 6s linear infinite',
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'float-slow 14s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 7s ease-in-out infinite',
        'spin-slow': 'spin-slow 24s linear infinite',
      },
    },
  },
  plugins: [],
};
