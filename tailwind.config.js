/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        shweta: '#FAF8F3',
        vibhuti: '#EFECE4',
        rudraksha: '#5C4033',
        masi: '#1C1E21',
        agni: '#D8522B',
        sage: '#4A6B5D',
        gold: '#C88D28',
      },
      fontFamily: {
        serif: ['"EB Garamond"', 'Georgia', 'serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
