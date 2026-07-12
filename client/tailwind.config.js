/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  'hsl(220, 100%, 97%)',
          100: 'hsl(220, 91%, 93%)',
          200: 'hsl(220, 87%, 85%)',
          300: 'hsl(220, 83%, 75%)',
          400: 'hsl(220, 78%, 65%)',
          500: 'hsl(220, 73%, 54%)',
          600: 'hsl(220, 68%, 46%)',
          700: 'hsl(220, 65%, 38%)',
          800: 'hsl(220, 62%, 28%)',
          900: 'hsl(220, 60%, 18%)',
          950: 'hsl(220, 58%, 10%)',
        },
        surface: {
          DEFAULT: 'hsl(222, 47%, 11%)',
          1: 'hsl(222, 40%, 14%)',
          2: 'hsl(222, 35%, 18%)',
          3: 'hsl(222, 30%, 22%)',
          4: 'hsl(222, 25%, 26%)',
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
