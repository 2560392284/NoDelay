/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    screens: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    },
    extend: {
      // 色彩系统（映射 CSS 变量）
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        border: 'var(--border)',
        text: 'var(--text)',
        'text-muted': 'var(--text-muted)',
        'text-faint': 'var(--text-faint)',
        accent: 'var(--accent)',
        'accent-soft': 'var(--accent-soft)',
        danger: 'var(--danger)',
      },
      // 课程色板
      course: {
        moss: '#5C8A72',
        fog: '#6E8CA8',
        clay: '#B5795C',
        lotus: '#8C7CA0',
        mustard: '#C09A4E',
        brick: '#B8787F',
        slate: '#6E8888',
        apricot: '#C08A5A',
      },
      // 间距（4pt 网格）
      spacing: {
        '20': '5rem',
      },
      // 圆角
      borderRadius: {
        card: '16px',
        btn: '12px',
        input: '12px',
        tag: '999px',
        block: '10px',
      },
      // 字体
      fontFamily: {
        sans: [
          '-apple-system',
          'PingFang SC',
          'HarmonyOS Sans SC',
          'Microsoft YaHei',
          'system-ui',
          'sans-serif',
        ],
      },
      // 动效
      transitionTimingFunction: {
        'spring': 'cubic-bezier(.2,0,0,1)',
        'sheet': 'cubic-bezier(.32,.72,0,1)',
      },
      transitionDuration: {
        'btn': '120ms',
        'checked': '240ms',
        'page': '180ms',
        'sheet': '260ms',
      },
      // 数字等宽
      fontVariantNumeric: {
        tabular: 'tabular-nums',
      },
    },
  },
  plugins: [],
}
