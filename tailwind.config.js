/** @type {import('tailwindcss').Config} */
export default {
  future: {
    hoverOnlyWhenSupported: true,
  },
  darkMode: ['class', '[data-theme="dark"]'],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--ih-bg) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--ih-surface) / <alpha-value>)',
          elevated: 'rgb(var(--ih-surface-elevated) / <alpha-value>)',
          muted: 'rgb(var(--ih-surface-muted) / <alpha-value>)',
          subtle: 'rgb(var(--ih-surface-subtle) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'rgb(var(--ih-border) / <alpha-value>)',
          strong: 'rgb(var(--ih-border-strong) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--ih-ink) / <alpha-value>)',
          secondary: 'rgb(var(--ih-ink-secondary) / <alpha-value>)',
          muted: 'rgb(var(--ih-ink-muted) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'rgb(var(--ih-primary) / <alpha-value>)',
          hover: 'rgb(var(--ih-primary-hover) / <alpha-value>)',
          text: 'rgb(var(--ih-primary-text) / <alpha-value>)',
          soft: 'rgb(var(--ih-primary-soft) / <alpha-value>)',
          300: 'rgb(var(--ih-primary-text) / <alpha-value>)',
          400: 'rgb(var(--ih-primary-text) / <alpha-value>)',
          500: 'rgb(var(--ih-primary) / <alpha-value>)',
          600: 'rgb(var(--ih-primary-hover) / <alpha-value>)',
          700: 'rgb(var(--ih-primary-hover) / <alpha-value>)',
          900: 'rgb(var(--ih-primary-soft) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--ih-accent) / <alpha-value>)',
          soft: 'rgb(var(--ih-accent-soft) / <alpha-value>)',
          blue: 'rgb(var(--ih-accent) / <alpha-value>)',
        },
        success: {
          DEFAULT: 'rgb(var(--ih-success) / <alpha-value>)',
          solid: 'rgb(var(--ih-success-solid) / <alpha-value>)',
          soft: 'rgb(var(--ih-success-soft) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--ih-warning) / <alpha-value>)',
          solid: 'rgb(var(--ih-warning-solid) / <alpha-value>)',
          soft: 'rgb(var(--ih-warning-soft) / <alpha-value>)',
        },
        danger: {
          DEFAULT: 'rgb(var(--ih-danger) / <alpha-value>)',
          solid: 'rgb(var(--ih-danger-solid) / <alpha-value>)',
          soft: 'rgb(var(--ih-danger-soft) / <alpha-value>)',
        },
        /* Aliases legados mapeados para os novos tokens */
        dark: {
          950: 'rgb(var(--ih-bg) / <alpha-value>)',
          900: 'rgb(var(--ih-surface-muted) / <alpha-value>)',
          800: 'rgb(var(--ih-surface) / <alpha-value>)',
          700: 'rgb(var(--ih-border) / <alpha-value>)',
          600: 'rgb(var(--ih-border-strong) / <alpha-value>)',
          500: 'rgb(var(--ih-ink-muted) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'ih-xs': 'var(--ih-shadow-xs)',
        'ih-sm': 'var(--ih-shadow-sm)',
        'ih-md': 'var(--ih-shadow-md)',
        'ih-lg': 'var(--ih-shadow-lg)',
      },
    },
  },
  plugins: [],
};
