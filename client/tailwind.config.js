/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eef4ff',
          100: '#dbe7ff',
          200: '#bcd1ff',
          300: '#8eb1ff',
          400: '#5a86ff',
          500: '#3a64f5',
          600: '#2848db',
          700: '#1f38ae',
          800: '#1c328b',
          900: '#1b2d70',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
