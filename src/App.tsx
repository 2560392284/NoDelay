import { useEffect, lazy, Suspense } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { useAppStore, applyTheme } from '@/stores/useAppStore'

// 页面按路由懒加载：首屏只下载当前路由的 chunk，其余页面跳转时再取。
// 页面 chunk 都会被 PWA 预缓存，离线访问同样可用。
const Onboarding = lazy(() => import('@/pages/Onboarding'))
const Today = lazy(() => import('@/pages/Today'))
const Timetable = lazy(() => import('@/pages/Timetable'))
const CourseDetail = lazy(() => import('@/pages/CourseDetail'))
const Todos = lazy(() => import('@/pages/Todos'))
const Planner = lazy(() => import('@/pages/Planner'))
const Goals = lazy(() => import('@/pages/Goals'))
const Countdown = lazy(() => import('@/pages/Countdown'))
const Focus = lazy(() => import('@/pages/Focus'))
const Diary = lazy(() => import('@/pages/Diary'))
const DiaryEdit = lazy(() => import('@/pages/DiaryEdit'))
const Import = lazy(() => import('@/pages/Import'))
const Settings = lazy(() => import('@/pages/Settings'))
const More = lazy(() => import('@/pages/More'))

/** 路由被包在 AppShell 的 Outlet 里，骨架只替换内容区，导航不闪 */
function PageSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="space-y-4">
      <span className="sr-only">正在加载页面</span>
      <div className="h-7 w-36 rounded-[6px] bg-[var(--surface-2)] animate-pulse" />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-24 rounded-card border border-[var(--border)] bg-surface animate-pulse"
        />
      ))}
    </div>
  )
}

/** 每个路由元素单独设 Suspense 边界，避免外壳一起被卸载 */
function Page({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
}

// 受保护路由：未完成学段选择时跳 Onboarding
function RequireStage({ children }: { children: React.ReactNode }) {
  const stage = useAppStore((s) => s.stage)
  if (!stage) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

export default function App() {
  const theme = useAppStore((s) => s.theme)

  // 初始化主题
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  return (
    <BrowserRouter>
      <Routes>
        {/* 首次启动引导 */}
        <Route
          path="/onboarding"
          element={
            <Page>
              <Onboarding />
            </Page>
          }
        />

        {/* 主应用（需已选学段） */}
        <Route
          element={
            <RequireStage>
              <AppShell />
            </RequireStage>
          }
        >
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route
            path="/today"
            element={
              <Page>
                <Today />
              </Page>
            }
          />
          <Route
            path="/timetable"
            element={
              <Page>
                <Timetable />
              </Page>
            }
          />
          <Route
            path="/course/:id"
            element={
              <Page>
                <CourseDetail />
              </Page>
            }
          />
          <Route
            path="/todos"
            element={
              <Page>
                <Todos />
              </Page>
            }
          />
          <Route
            path="/planner"
            element={
              <Page>
                <Planner />
              </Page>
            }
          />
          <Route
            path="/focus"
            element={
              <Page>
                <Focus />
              </Page>
            }
          />
          <Route
            path="/goals"
            element={
              <Page>
                <Goals />
              </Page>
            }
          />
          <Route
            path="/countdown"
            element={
              <Page>
                <Countdown />
              </Page>
            }
          />
          <Route
            path="/diary"
            element={
              <Page>
                <Diary />
              </Page>
            }
          />
          <Route
            path="/diary/edit"
            element={
              <Page>
                <DiaryEdit />
              </Page>
            }
          />
          {/* 周月总结已合并进日记页，旧地址统一跳转 */}
          <Route path="/review" element={<Navigate to="/diary?tab=week" replace />} />
          <Route
            path="/import"
            element={
              <Page>
                <Import />
              </Page>
            }
          />
          <Route
            path="/settings"
            element={
              <Page>
                <Settings />
              </Page>
            }
          />
          <Route
            path="/more"
            element={
              <Page>
                <More />
              </Page>
            }
          />
        </Route>

        {/* 404 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
