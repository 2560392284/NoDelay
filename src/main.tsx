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
  await db.delete()
  localStorage.setItem('nodelay.seedVersion', SEED_VERSION)
}

await seedIfEmpty()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
