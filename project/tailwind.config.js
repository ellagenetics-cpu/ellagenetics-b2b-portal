/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2CCCD3',
          dark: '#08A3AF',
        },
        teal: {
          light: '#2CCCD3',
          DEFAULT: '#2CCCD3',
          dark: '#08A3AF',
        },
      },
      fontFamily: {
        sans: ['Montserrat', 'sans-serif'],
      },
      fontWeight: {
        extralight: '200',
        regular: '400',
        medium: '500',
        bold: '700',
      },
      letterSpacing: {
        wider: '0.05em',
      },
    },
  },
  plugins: [],
};
