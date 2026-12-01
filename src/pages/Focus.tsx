import { useEffect, useRef, useState } from 'react'
import { Play, Pause, Square, RotateCcw } from 'lucide-react'
import { TimerRing } from '@/components/pomodoro/TimerRing'
import { Button } from '@/components/ui/Button'
import { useTimerStore, MODE_MINUTES } from '@/stores/useTimerStore'
import { useTodayPomodoro } from '@/db/repositories/queries'
import { todayStr } from '@/lib/date'
import { usePlatform } from '@/hooks/usePlatform'

const MODES: { v: 'focus' | 'shortBreak' | 'longBreak'; label: string; min: number }[] = [
  { v: 'focus', label: '专注', min: MODE_MINUTES.focus },
  { v: 'shortBreak', label: '短休', min: MODE_MINUTES.shortBreak },
  { v: 'longBreak', label: '长休', min: MODE_MINUTES.longBreak },
]

export default function Focus() {
  const platform = usePlatform()
  const status = useTimerStore((s) => s.status)
  const mode = useTimerStore((s) => s.mode)
  const setMode = useTimerStore((s) => s.setMode)
  const start = useTimerStore((s) => s.start)
  const pause = useTimerStore((s) => s.pause)
  const resume = useTimerStore((s) => s.resume)
  const reset = useTimerStore((s) => s.reset)
  const tick = useTimerStore((s) => s.tick)
  const todayPomodoros = useTodayPomodoro(todayStr())
  const intervalRef = useRef<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // tick 循环
  useEffect(() => {
    intervalRef.current = window.setInterval(() => tick(), 1000)
    return () => { if (intervalRef.current) window.clearInterval(intervalRef.current) }
  }, [tick])

  // 结束时给出可被读屏播报的提示，替代阻塞式 alert
  useEffect(() => {
    if (status === 'finished') {
      setNotice(mode === 'focus' ? '专注完成，休息一下吧' : '休息结束，继续专注')
    } else {
      setNotice(null)
    }
  }, [status, mode])

  const completedToday = (todayPomodoros ?? []).filter((p) => p.completed && p.mode === 'focus')
  const totalMinutes = completedToday.reduce((sum, p) => sum + (p.actualMinutes ?? p.plannedMinutes), 0)
  const isRunning = status === 'running'
  const isPaused = status === 'paused'

  const shared = {
    status, mode, setMode, start, pause, resume, reset,
    completedToday, totalMinutes, MODES, isRunning, isPaused, notice,
  }

  return platform === 'desktop'
    ? <FocusDesktop {...shared} />
    : <FocusMobile {...shared} />
}

// ========== 移动端 ==========

interface FocusMobileProps {
  status: string
  mode: string
  setMode: (m: 'focus' | 'shortBreak' | 'longBreak') => void
  start: () => void
  pause: () => void
  resume: () => void
  reset: (record?: boolean) => void
  completedToday: any[]
  totalMinutes: number
  MODES: typeof MODES
  isRunning: boolean
  isPaused: boolean
  notice: string | null
}

function FocusMobile({ status, mode, setMode, start, pause, resume, reset, completedToday, totalMinutes, MODES, isRunning, isPaused, notice }: FocusMobileProps) {
  return (
    <div className="flex flex-col items-center py-8 gap-8">
      {/* 模式切换 */}
      <div className="flex gap-2">
        {MODES.map((m) => (
          <button
            key={m.v}
            type="button"
            onClick={() => setMode(m.v)}
            disabled={isRunning || isPaused}
            title={isRunning || isPaused ? '计时进行中，暂停或结束后可切换模式' : undefined}
            className={[
              'h-9 px-4 rounded-btn text-[13px] font-medium transition-colors',
              mode === m.v ? 'bg-[var(--accent)] text-[var(--surface)]' : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
              isRunning || isPaused ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90',
            ].join(' ')}
          >
            {m.label} · {m.min}分
          </button>
        ))}
      </div>

      <TimerRing size={240} />

      <div className="h-6 text-[14px] text-[var(--text-muted)]">{renderStatus(status)}</div>

      {/* 结束提示：读屏可播报 */}
      <div role="status" aria-live="polite" className="min-h-[20px]">
        {notice && (
          <p className="text-[14px] text-[var(--accent)] font-medium">{notice}</p>
        )}
      </div>

      <div className="flex items-center gap-3">
        {(isRunning || isPaused) && (
          <Button variant="ghost" size="md" onClick={() => reset(true)}
            className="!h-11 !w-11 !px-0 !rounded-full" aria-label="放弃当前番茄">
            <Square size={18} aria-hidden="true" />
          </Button>
        )}

        {status === 'idle' && <Button onClick={start} size="lg"><Play size={20} className="mr-1" aria-hidden="true" /> 开始</Button>}
        {isRunning && <Button onClick={pause} size="lg"><Pause size={20} className="mr-1" aria-hidden="true" /> 暂停</Button>}
        {isPaused && <Button onClick={resume} size="lg"><Play size={20} className="mr-1" aria-hidden="true" /> 继续</Button>}
        {status === 'finished' && <Button onClick={() => reset()} size="lg"><RotateCcw size={20} className="mr-1" aria-hidden="true" /> 重置</Button>}

        {status === 'idle' && (
          <Button variant="ghost" size="md" onClick={() => reset()}
            className="!h-11 !w-11 !px-0 !rounded-full" aria-label="重置计时">
            <RotateCcw size={18} aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="w-full max-w-md mt-4 rounded-card bg-surface border border-[var(--border)] p-4">
        <div className="text-[13px] font-semibold text-[var(--text-muted)] mb-3 uppercase tracking-[0.04em]">今日专注</div>
        <div className="flex items-center justify-around">
          <div className="text-center">
            <div className="text-[28px] font-bold text-[var(--accent)] tabular-nums">{(completedToday as any[]).length}</div>
            <div className="text-[12px] text-[var(--text-muted)] mt-0.5">完成次数</div>
          </div>
          <div className="w-px h-10 bg-[var(--border)]" />
          <div className="text-center">
            <div className="text-[28px] font-bold text-[var(--accent)] tabular-nums">{totalMinutes}</div>
            <div className="text-[12px] text-[var(--text-muted)] mt-0.5">分钟</div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ========== 桌面端（左右分栏）==========

function FocusDesktop({ status, mode, setMode, start, pause, resume, reset, completedToday, totalMinutes, MODES, isRunning, isPaused, notice }: FocusMobileProps) {
  return (
    <div className="flex gap-8 py-8">
      {/* 左列：大环 */}
      <div className="flex-shrink-0 flex items-center justify-center">
        <TimerRing size={320} />
      </div>

      {/* 右列：控制 + 统计 + 历史 */}
      <div className="flex-1 max-w-md flex flex-col gap-6">
        {/* 模式切换 */}
        <div className="flex gap-2">
          {MODES.map((m) => (
            <button
              key={m.v}
              type="button"
              onClick={() => setMode(m.v)}
              disabled={isRunning || isPaused}
              title={isRunning || isPaused ? '计时进行中，暂停或结束后可切换模式' : undefined}
              className={[
                'h-10 px-5 rounded-btn text-[14px] font-medium transition-colors flex-1',
                mode === m.v ? 'bg-[var(--accent)] text-[var(--surface)]' : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                isRunning || isPaused ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-90',
              ].join(' ')}
            >
              {m.label} · {m.min}分
            </button>
          ))}
        </div>

        {/* 状态 + 按钮 */}
        <div className="rounded-card bg-surface border border-[var(--border)] p-5">
          <div className="text-[13px] text-[var(--text-muted)] mb-4 uppercase tracking-[0.04em]">状态</div>
          <div className="text-[16px] font-semibold text-[var(--text)] mb-4">{renderStatus(status)}</div>
          <div role="status" aria-live="polite" className="min-h-[20px]">
            {notice && <p className="text-[14px] text-[var(--accent)] font-medium mb-4">{notice}</p>}
          </div>
          <div className="flex items-center gap-2">
            {(isRunning || isPaused) && (
              <Button variant="ghost" size="md" onClick={() => reset(true)} aria-label="放弃当前番茄">
                <Square size={16} className="mr-1" aria-hidden="true" /> 放弃
              </Button>
            )}
            {status === 'idle' && <Button onClick={start} size="lg" className="flex-1"><Play size={18} className="mr-1" aria-hidden="true" /> 开始专注</Button>}
            {isRunning && <Button onClick={pause} size="lg" className="flex-1"><Pause size={18} className="mr-1" aria-hidden="true" /> 暂停</Button>}
            {isPaused && <Button onClick={resume} size="lg" className="flex-1"><Play size={18} className="mr-1" aria-hidden="true" /> 继续</Button>}
            {status === 'finished' && <Button onClick={() => reset()} size="lg" className="flex-1"><RotateCcw size={18} className="mr-1" aria-hidden="true" /> 重置</Button>}
          </div>
        </div>

        {/* 统计 */}
        <div className="rounded-card bg-surface border border-[var(--border)] p-5">
          <div className="text-[13px] font-semibold text-[var(--text-muted)] mb-4 uppercase tracking-[0.04em]">今日统计</div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[32px] font-bold text-[var(--accent)] tabular-nums">{(completedToday as any[]).length}</div>
              <div className="text-[13px] text-[var(--text-muted)] mt-1">完成次数</div>
            </div>
            <div>
              <div className="text-[32px] font-bold text-[var(--accent)] tabular-nums">{totalMinutes}</div>
              <div className="text-[13px] text-[var(--text-muted)] mt-1">专注分钟</div>
            </div>
          </div>
        </div>

        {/* 今日历史 */}
        {(completedToday as any[]).length > 0 && (
          <div className="rounded-card bg-surface border border-[var(--border)] p-5">
            <div className="text-[13px] font-semibold text-[var(--text-muted)] mb-3 uppercase tracking-[0.04em]">今日记录</div>
            <div className="space-y-2">
              {(completedToday as any[]).slice(-5).reverse().map((p, i) => (
                <div key={p.id ?? i} className="flex items-center gap-3 text-[13px]">
                  <div className="w-2 h-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  <span className="text-[var(--text-muted)]">
                    {new Date(p.startedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[var(--text)]">{p.actualMinutes ?? p.plannedMinutes} 分钟 {p.mode === 'focus' ? '专注' : '休息'}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function renderStatus(status: string): string {
  switch (status) {
    case 'idle': return '准备开始'
    case 'running': return '专注中…'
    case 'paused': return '已暂停'
    case 'finished': return '已完成'
    default: return ''
  }
}
