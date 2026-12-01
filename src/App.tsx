import { useEffect } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { useAppStore, applyTheme } from '@/stores/useAppStore'

// 页面
import Onboarding from '@/pages/Onboarding'
import Today from '@/pages/Today'
import Timetable from '@/pages/Timetable'
import CourseDetail from '@/pages/CourseDetail'
import Todos from '@/pages/Todos'
import Planner from '@/pages/Planner'
import Goals from '@/pages/Goals'
import Countdown from '@/pages/Countdown'
import Focus from '@/pages/Focus'
import Diary from '@/pages/Diary'
import DiaryEdit from '@/pages/DiaryEdit'
import Review from '@/pages/Review'
import ReviewEdit from '@/pages/ReviewEdit'
import Import from '@/pages/Import'
import Settings from '@/pages/Settings'
import More from '@/pages/More'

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
        <Route path="/onboarding" element={<Onboarding />} />

        {/* 主应用（需已选学段） */}
        <Route
          element={
            <RequireStage>
              <AppShell />
            </RequireStage>
          }
        >
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/today" element={<Today />} />
          <Route path="/timetable" element={<Timetable />} />
          <Route path="/course/:id" element={<CourseDetail />} />
          <Route path="/todos" element={<Todos />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/focus" element={<Focus />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/countdown" element={<Countdown />} />
          <Route path="/diary" element={<Diary />} />
          <Route path="/diary/edit" element={<DiaryEdit />} />
          <Route path="/review" element={<Review />} />
          <Route path="/review/edit" element={<ReviewEdit />} />
          <Route path="/import" element={<Import />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/more" element={<More />} />
        </Route>

        {/* 404 */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
