import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { db } from './db/schema'
import { seedIfEmpty } from './db/seed'

// seed 版本升级时清库重新初始化（幂等）
const SEED_VERSION = '2'
const currentVersion = localStorage.getItem('nodelay.seedVersion')
if (currentVersion !== SEED_VERSION) {
  // delete() 默认会关闭实例并禁止自动重开，后续查询会抛 DatabaseClosedError，
  // 必须传 disableAutoOpen: false 让下面的 seedIfEmpty() 能重新建库
  await db.delete({ disableAutoOpen: false })
  localStorage.setItem('nodelay.seedVersion', SEED_VERSION)
}

// 初始化失败也必须渲染，否则用户看到的是纯白屏
try {
  await seedIfEmpty()
} catch (err) {
  console.error('[db] 初始化失败', err)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
