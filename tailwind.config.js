/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          900: '#050812',
          800: '#08111F',
          700: '#0B1630',
          600: '#141E3D'
        },
        primary: {
          500: '#0066FF',
          600: '#0052CC',
          700: '#0040A0'
        },
        accent: {
          blue: '#00E0FF'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif']
      }
    },
  },
  plugins: [],
}
