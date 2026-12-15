/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ivory: { DEFAULT: '#F6EFE4', 50: '#FFFCF7', 100: '#F6EFE4', 200: '#EFE5D5' },
        charcoal: { DEFAULT: '#1A1612', 50: '#2B251D', 100: '#211C16', 900: '#0F0D0A' },
        champagne: { DEFAULT: '#C9993F', light: '#E4BE6E', muted: '#B08A3E', deep: '#946B1F' },
        platinum: '#F8FAFC',
      },
      fontFamily: {
        display: ['"Playfair Display"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        arabic: ['"IBM Plex Sans Arabic"', 'Tahoma', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(60,40,10,0.05), 0 6px 18px rgba(60,40,10,0.05)',
        elev: '0 12px 36px rgba(40,26,6,0.14)',
        gold: '0 8px 22px rgba(201,153,63,0.35)',
      },
      borderRadius: { xl2: '18px' },
    },
  },
  plugins: [],
}
