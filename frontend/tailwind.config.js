/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f4ff',
          100: '#e0eaff',
          500: '#667eea',
          600: '#5a6fd6',
          700: '#4f5bc9',
        },
        secondary: {
          500: '#764ba2',
          600: '#6a4191',
        },
        weak: {
          100: '#fee2e2',
          500: '#ef4444',
          600: '#dc2626',
        },
        medium: {
          100: '#fef3c7',
          500: '#f59e0b',
          600: '#d97706',
        },
        strong: {
          100: '#d1fae5',
          500: '#10b981',
          600: '#059669',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}