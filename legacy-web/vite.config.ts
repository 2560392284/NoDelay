import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  // 相对路径，为阶段 13 鸿蒙壳 rawfile 加载预留
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '课表待办',
        short_name: 'NoDelay',
        description: '课表 + 待办 + 番茄钟 + 日记',
        theme_color: '#3F6B58',
        background_color: '#FBFAF7',
        display: 'standalone',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
