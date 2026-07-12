/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#f8f6f8',
          100: '#efeef0',
          200: '#dad5dc',
          300: '#c5bbc8',
          400: '#a393a5',
          500: '#875A7B', // Primary Odoo brand
          600: '#714B67', // Darker Odoo accent
          700: '#5e3f56',
          800: '#4e3447',
          900: '#412d3b',
          950: '#2c1e28',
        },
        surface: {
          DEFAULT: '#FFFFFF', // Clean white
          1: '#F9FAFB', // Light gray background
          2: '#F3F4F6',
          3: '#E5E7EB',
          4: '#D1D5DB',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { transform: 'translateY(10px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
      },
    },
  },
  plugins: [],
}
