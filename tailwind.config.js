/** @type {import('tailwindcss').Config} */
const colorNames = ['emerald', 'amber', 'rose', 'sky', 'violet', 'teal', 'slate'];
const states = ['optimal', 'warning', 'critical'];

const safelist = [];
colorNames.forEach((c) => {
  [`bg-${c}-400`, `bg-${c}-500`, `bg-${c}-500/10`, `bg-${c}-500/15`, `bg-${c}-500/20`].forEach((cls) => safelist.push(cls));
  [`border-${c}-400`, `border-${c}-500`, `border-${c}-500/30`, `border-${c}-500/40`].forEach((cls) => safelist.push(cls));
  [`text-${c}-300`, `text-${c}-400`].forEach((cls) => safelist.push(cls));
  [`ring-${c}-500/30`, `ring-${c}-500/40`].forEach((cls) => safelist.push(cls));
});
// ring/variant color combos used dynamically
['teal', 'rose', 'amber', 'slate'].forEach((c) => {
  safelist.push(`border-${c}-500/30`, `border-${c}-500/40`, `border-${c}-500/30`);
  safelist.push(`bg-${c}-500/10`, `text-${c}-300`);
});

export default {
  safelist,
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: {
          950: '#070b14',
          900: '#0b1120',
          850: '#0e1626',
          800: '#111c30',
          700: '#1a2840',
          600: '#243654',
          500: '#33496b',
        },
        teal: {
          glow: '#2dd4bf',
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scan': 'scan 6s linear infinite',
        'shimmer': 'shimmer 2.5s linear infinite',
      },
      keyframes: {
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
