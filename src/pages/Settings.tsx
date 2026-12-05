import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eraser,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Target,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { clearAllData, clearSampleData, exportBackup, importBackup } from '@/db/backup'
import {
  fireReminder,
  notificationPermission,
  requestNotificationPermission,
} from '@/lib/notify'
import {
  appendPeriod,
  removePeriod,
  resetPeriods,
  setPeriods,
  usePeriods,
} from '@/lib/periods'
import type { Period } from '@/lib/periods'
import { useAppStore, type GoalMode, type Theme } from '@/stores/useAppStore'

const GOAL_MODE_OPTIONS: { v: GoalMode; label: string; hint: string }[] = [
  { v: 'both', label: '都显示', hint: 'OKR 与习惯打卡分成两个 Tab' },
  { v: 'okr', label: '只看 OKR', hint: '目标 + 关键结果，看长期结果' },
  { v: 'habit', label: '只看习惯打卡', hint: '每天/每周/每月打卡与连续天数' },
]

const THEME_OPTIONS: { v: Theme; label: string; hint: string }[] = [
  { v: 'system', label: '跟随系统', hint: '跟随手机或电脑的深色模式自动切换' },
  { v: 'light', label: '浅色', hint: '始终使用浅色界面' },
  { v: 'dark', label: '深色', hint: '始终使用深色界面' },
]

const PERMISSION_TEXT: Record<NotificationPermission | 'unsupported', string> = {
  granted: '已授权，提醒时会发送系统通知',
  denied: '已被浏览器拒绝，请在网站设置里重新允许',
  default: '尚未授权，点击右侧按钮开启',
  unsupported: '当前浏览器不支持系统通知，仍会显示页面内提醒',
}

/** 设置页的开关行 */
function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="font-medium text-[var(--text)]">{label}</div>
        <div className="text-sm text-[var(--text-muted)] mt-0.5">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={[
          'relative w-11 h-6 shrink-0 rounded-full border transition-colors',
          checked
            ? 'bg-[var(--accent)] border-[var(--accent)]'
            : 'bg-[var(--surface-2)] border-[var(--border)]',
        ].join(' ')}
      >
        <span
          className={[
            'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0',
          ].join(' ')}
        />
      </button>
    </div>
  )
}

type Action = 'import' | 'sample' | 'all'
type BusyAction = Action | 'export' | null

interface Confirmation {
  action: Action
  file?: File
}

const confirmationText: Record<Action, { title: string; description: string; confirm: string }> = {
  import: {
    title: '用备份替换当前数据？',
    description: '当前的课程、课表、待办、专注、目标、日记与总结等数据库内容将被备份替换，且无法撤销。界面与节次设置不受影响，建议先导出当前数据。',
    confirm: '确认替换',
  },
  sample: {
    title: '清除初始示例数据？',
    description: '将删除初始示例课程、相关课段和示例待办。自己添加的课程、待办和专注记录会保留。',
    confirm: '清除示例',
  },
  all: {
    title: '清空全部数据？',
    description: '所有课程、课表、待办、专注、目标、日记与总结等数据库内容都会被永久删除，且无法撤销。界面与节次设置会保留。请先确认已经导出备份。',
    confirm: '全部清空',
  },
}

/** 按开始时间把节次分成上午 / 下午 / 晚上，12 节铺开时更好定位 */
function groupPeriods(periods: Period[]): { label: string; items: Period[] }[] {
  const groups: { label: string; items: Period[] }[] = [
    { label: '上午', items: [] },
    { label: '下午', items: [] },
    { label: '晚上', items: [] },
  ]
  for (const p of periods) {
    const hour = Number(p.start.split(':')[0])
    const idx = hour < 12 ? 0 : hour < 18 ? 1 : 2
    groups[idx].items.push(p)
  }
  return groups.filter((g) => g.items.length > 0)
}

export default function Settings() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const periods = usePeriods()
  const goalMode = useAppStore((s) => s.goalMode)
  const setGoalMode = useAppStore((s) => s.setGoalMode)
  const theme = useAppStore((s) => s.theme)
  const setTheme = useAppStore((s) => s.setTheme)
  const notificationsEnabled = useAppStore((s) => s.notificationsEnabled)
  const setNotificationsEnabled = useAppStore((s) => s.setNotificationsEnabled)
  const soundEnabled = useAppStore((s) => s.soundEnabled)
  const setSoundEnabled = useAppStore((s) => s.setSoundEnabled)
  const [permission, setPermission] = useState(notificationPermission())
  const [requesting, setRequesting] = useState(false)
  const [busy, setBusy] = useState<BusyAction>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null)

  // 用户可能在浏览器设置里改了权限，回到页面时刷新一次状态
  useEffect(() => {
    const refresh = () => setPermission(notificationPermission())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  async function handleEnableNotifications() {
    setRequesting(true)
    try {
      setPermission(await requestNotificationPermission())
    } finally {
      setRequesting(false)
    }
  }

  function handleTestReminder() {
    fireReminder(
      {
        title: '提醒测试',
        body: '看到这条说明页面内提醒正常；授权系统通知后还会收到一条系统通知。',
        tag: 'nodelay-test',
      },
      { sound: true }
    )
  }

  function updatePeriodTime(period: number, patch: { start?: string; end?: string }) {
    setPeriods(periods.map((p) => (p.period === period ? { ...p, ...patch } : p)))
  }

  async function handleExport() {
    setBusy('export')
    setNotice(null)
    try {
      const json = await exportBackup()
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `nodelay-backup-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      URL.revokeObjectURL(url)
      setNotice({ error: false, text: '备份文件已导出，请妥善保存。' })
    } catch (error) {
      setNotice({ error: true, text: `导出失败：${error instanceof Error ? error.message : '请重试'}` })
    } finally {
      setBusy(null)
    }
  }

  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setNotice(null)
    setConfirmation({ action: 'import', file })
  }

  async function handleConfirm() {
    if (!confirmation) return
    const { action, file } = confirmation
    setBusy(action)
    setNotice(null)
    try {
      if (action === 'import' && file) await importBackup(await file.text())
      if (action === 'sample') await clearSampleData()
      if (action === 'all') await clearAllData()
      setConfirmation(null)
      setNotice({
        error: false,
        text: action === 'import' ? '备份已恢复。' : action === 'sample' ? '初始示例数据已清除。' : '全部数据已清空。',
      })
    } catch (error) {
      setConfirmation(null)
      setNotice({ error: true, text: `操作失败：${error instanceof Error ? error.message : '请重试'}` })
    } finally {
      setBusy(null)
    }
  }

  const dialog = confirmation ? confirmationText[confirmation.action] : null

  return (
    <div className="content-max">
      <h1 className="text-2xl font-bold mb-2">设置</h1>
      <p className="text-[var(--text-muted)] text-sm mb-6">管理节次时间与 NoDelay 保存在当前浏览器中的数据</p>

      {/* 节次时间 */}
      <section className="rounded-card border border-[var(--border)] bg-surface p-5 mb-4">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
            <Clock size={20} className="text-[var(--accent)]" />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--text)]">节次时间</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              决定课表显示多少节以及每节的起止时间，所有课程共用同一套节次
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {groupPeriods(periods).map((group) => (
            <div key={group.label}>
              <div className="text-[12px] font-semibold text-[var(--text-muted)] mb-1.5 pl-1">{group.label}</div>
              <div className="space-y-2">
                {group.items.map((p) => (
                  <div key={p.period} className="flex items-start gap-2">
                    <span className="w-14 shrink-0 pt-2 text-[13px] text-[var(--text-muted)] tabular-nums">
                      第 {p.period} 节
                    </span>
                    {/* 320px 窄屏放不下两个时间框，改为上下两行，避免整页横向滚动 */}
                    <div className="flex flex-1 min-w-0 items-center gap-1.5 max-[359px]:flex-col max-[359px]:items-stretch">
                      <input
                        type="time"
                        value={p.start}
                        aria-label={`第 ${p.period} 节开始时间`}
                        onChange={(e) => {
                          if (e.target.value) updatePeriodTime(p.period, { start: e.target.value })
                        }}
                        className="flex-1 min-w-0 h-9 px-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                      />
                      <span className="text-[12px] text-[var(--text-faint)] shrink-0 max-[359px]:hidden">至</span>
                      <input
                        type="time"
                        value={p.end}
                        aria-label={`第 ${p.period} 节结束时间`}
                        onChange={(e) => {
                          if (e.target.value) updatePeriodTime(p.period, { end: e.target.value })
                        }}
                        className="flex-1 min-w-0 h-9 px-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setPeriods(removePeriod(periods, p.period))}
                      disabled={periods.length <= 1}
                      aria-label={`删除第 ${p.period} 节`}
                      className="w-9 h-9 shrink-0 rounded-btn flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-2)] disabled:opacity-30 transition-colors"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          <Button variant="secondary" size="sm" onClick={() => setPeriods(appendPeriod(periods))} className="gap-1.5">
            <Plus size={15} aria-hidden="true" />
            添加一节
          </Button>
          <Button variant="ghost" size="sm" onClick={resetPeriods} className="gap-1.5">
            <RotateCcw size={15} aria-hidden="true" />
            恢复默认
          </Button>
        </div>
      </section>

      <section className="rounded-card border border-[var(--border)] bg-surface p-5 mb-4">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
            <Target size={20} className="text-[var(--accent)]" />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--text)]">目标方式</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              只影响目标页展示，已有数据不会删除，随时能切回来
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {GOAL_MODE_OPTIONS.map((option) => (
            <button
              key={option.v}
              type="button"
              onClick={() => setGoalMode(option.v)}
              aria-pressed={goalMode === option.v}
              className={[
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-btn border text-left transition-colors',
                goalMode === option.v
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border)] hover:bg-[var(--surface-2)]',
              ].join(' ')}
            >
              <span
                className={[
                  'w-4 h-4 shrink-0 rounded-full border-2 flex items-center justify-center',
                  goalMode === option.v ? 'border-[var(--accent)]' : 'border-[var(--text-faint)]',
                ].join(' ')}
                aria-hidden="true"
              >
                {goalMode === option.v && <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-medium text-[var(--text)]">{option.label}</span>
                <span className="block text-[12px] text-[var(--text-muted)] mt-0.5">{option.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-card border border-[var(--border)] bg-surface p-5 mb-4">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
            <Palette size={20} className="text-[var(--accent)]" />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--text)]">外观</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              默认跟随系统，也可以固定使用浅色或深色
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2" role="group" aria-label="主题">
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.v}
              type="button"
              onClick={() => setTheme(option.v)}
              aria-pressed={theme === option.v}
              className={[
                'h-10 rounded-btn border text-[13px] font-medium transition-colors',
                theme === option.v
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)]',
              ].join(' ')}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-[var(--text-muted)] mt-3">
          {THEME_OPTIONS.find((option) => option.v === theme)?.hint}
        </p>
      </section>

      <section className="rounded-card border border-[var(--border)] bg-surface p-5 mb-4">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
            <Bell size={20} className="text-[var(--accent)]" />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--text)]">提醒</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              待办到点、番茄钟结束时提醒；提醒需要应用保持打开
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-btn border border-[var(--border)] px-3 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium text-[var(--text)] text-[14px]">系统通知权限</div>
              <p className="text-[12px] text-[var(--text-muted)] mt-0.5">{PERMISSION_TEXT[permission]}</p>
            </div>
            {permission === 'default' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleEnableNotifications}
                disabled={requesting}
                className="shrink-0"
              >
                {requesting ? '请求中…' : '开启'}
              </Button>
            )}
          </div>

          <ToggleRow
            label="系统通知"
            hint="已授权时，提醒会同时出现在系统通知里"
            checked={notificationsEnabled}
            onChange={setNotificationsEnabled}
          />
          <ToggleRow
            label="提示音"
            hint="番茄钟结束时播放两声提示音"
            checked={soundEnabled}
            onChange={setSoundEnabled}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4">
          <Button variant="secondary" size="sm" onClick={handleTestReminder} className="gap-1.5">
            <BellRing size={15} aria-hidden="true" />
            发送测试提醒
          </Button>
          <span className="text-xs text-[var(--text-muted)]">同时验证页面横幅、系统通知与提示音</span>
        </div>

        <p className="text-xs text-[var(--text-muted)] mt-3">
          关闭浏览器或标签页后，Web 版无法在后台唤醒，这是浏览器限制；应用内切页不会影响番茄钟计时。
        </p>
      </section>

      <section className="rounded-card border border-[var(--border)] bg-surface p-5 mb-4">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
            <Database size={20} className="text-[var(--accent)]" />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--text)]">备份与恢复</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              备份包含课程、课表、待办、专注、目标、日记与总结等数据库内容；不含主题、学段和节次设置。换设备或清理浏览器数据前，请先导出。
            </p>
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Button onClick={handleExport} disabled={busy !== null} className="gap-2 w-full">
            {busy === 'export' ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
            {busy === 'export' ? '正在导出…' : '导出备份'}
          </Button>
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={busy !== null} className="gap-2 w-full">
            <Upload size={18} />
            选择备份并恢复
          </Button>
        </div>
        <input ref={fileInputRef} type="file" accept=".json,application/json" aria-label="备份文件" tabIndex={-1} className="sr-only" onChange={handleFileSelect} />
        <p className="text-xs text-[var(--text-muted)] mt-3">恢复采用完整替换，不会把备份与当前数据混合。</p>
      </section>

      <section className="rounded-card border border-[var(--border)] bg-surface p-5">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
            <ShieldCheck size={20} className="text-[var(--accent)]" />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--text)]">数据清理</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">操作前会再次确认，清理后不会在下次启动时重建示例。</p>
          </div>
        </div>
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="font-medium text-[var(--text)]">清除示例数据</div>
              <div className="text-sm text-[var(--text-muted)]">保留自己添加的数据</div>
            </div>
            <Button variant="secondary" onClick={() => { setNotice(null); setConfirmation({ action: 'sample' }) }} disabled={busy !== null} className="gap-2 lg:shrink-0">
              <Eraser size={18} />
              清除示例
            </Button>
          </div>
          <div className="border-t border-[var(--border)]" />
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="font-medium text-[var(--danger)]">清空全部数据</div>
              <div className="text-sm text-[var(--text-muted)]">永久删除课程、待办、目标、日记与总结等数据库内容，保留界面与节次设置</div>
            </div>
            <Button variant="danger" onClick={() => { setNotice(null); setConfirmation({ action: 'all' }) }} disabled={busy !== null} className="gap-2 lg:shrink-0">
              <Trash2 size={18} />
              全部清空
            </Button>
          </div>
        </div>
      </section>

      {notice && (
        <div
          className={`mt-4 flex items-start gap-2 rounded-card border px-4 py-3 text-sm ${notice.error ? 'border-[var(--danger)] text-[var(--danger)]' : 'border-[var(--accent)] text-[var(--accent)]'}`}
          role={notice.error ? 'alert' : 'status'}
        >
          {notice.error
            ? <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            : <CheckCircle2 size={18} className="shrink-0 mt-0.5" aria-hidden="true" />}
          <span>{notice.text}</span>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmation}
        title={dialog?.title ?? ''}
        description={dialog?.description}
        confirmLabel={dialog?.confirm}
        cancelLabel="取消"
        danger={confirmation?.action !== 'sample'}
        busy={busy !== null}
        busyLabel="正在处理…"
        onConfirm={handleConfirm}
        onCancel={() => setConfirmation(null)}
      />
    </div>
  )
}
