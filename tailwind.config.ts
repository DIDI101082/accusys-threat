import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas:  'rgb(var(--c-canvas)  / <alpha-value>)',
        surface: 'rgb(var(--c-surface) / <alpha-value>)',
        ink:     'rgb(var(--c-ink)     / <alpha-value>)',
        line:    'rgb(var(--c-line)    / <alpha-value>)',
        brand:   'rgb(var(--c-brand)   / <alpha-value>)',
        accent:  'rgb(var(--c-accent)  / <alpha-value>)',
      },
      fontFamily: {
        sans:    ['var(--font-body)',    'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
