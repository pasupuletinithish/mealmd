/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Satoshi', 'sans-serif'],
        heading: ['Clash Display', 'sans-serif'],
      },
      colors: {
        green: {
          glow: 'rgba(34,197,94,0.15)',
          DEFAULT: '#22c55e',
          dim: '#16a34a',
        },
        bg: {
          DEFAULT: '#0a0a0a',
          2: '#111111',
          3: '#1a1a1a',
        },
        card: {
          DEFAULT: '#161616',
          2: '#1e1e1e',
        },
        border: {
          DEFAULT: 'rgba(255,255,255,0.07)',
          2: 'rgba(255,255,255,0.12)',
        },
        muted: {
          DEFAULT: '#888888',
          2: '#555555',
        }
      }
    },
  },
  plugins: [],
}
