import { useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Eraser,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { clearAllData, clearSampleData, exportBackup, importBackup } from '@/db/backup'

type Action = 'import' | 'sample' | 'all'
type BusyAction = Action | 'export' | null

interface Confirmation {
  action: Action
  file?: File
}

const confirmationText: Record<Action, { title: string; description: string; confirm: string }> = {
  import: {
    title: '用备份替换当前数据？',
    description: '当前的课程、课段、待办和专注记录将被备份内容替换，且无法撤销。建议先导出当前数据。',
    confirm: '确认替换',
  },
  sample: {
    title: '清除初始示例数据？',
    description: '将删除初始示例课程、相关课段和示例待办。自己添加的课程、待办和专注记录会保留。',
    confirm: '清除示例',
  },
  all: {
    title: '清空全部数据？',
    description: '所有课程、课段、待办和专注记录都会被永久删除，且无法撤销。请先确认已经导出备份。',
    confirm: '全部清空',
  },
}

export default function Settings() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<BusyAction>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null)

  async function handleExport() {
    setBusy('export')
    setNotice(null)
    try {
      const json = await exportBackup()
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `nodelay-backup-${new Date().toLocaleDateString('sv-SE')}.json`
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
      <p className="text-[var(--text-muted)] text-sm mb-6">管理 NoDelay 保存在当前浏览器中的数据</p>

      <section className="rounded-card border border-[var(--border)] bg-surface p-5 mb-4">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
            <Database size={20} className="text-[var(--accent)]" />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--text)]">备份与恢复</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              备份包含课程、课段、待办和专注记录。换设备或清理浏览器数据前，请先导出。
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
              <div className="text-sm text-[var(--text-muted)]">永久删除所有课程、待办和专注记录</div>
            </div>
            <Button variant="danger" onClick={() => { setNotice(null); setConfirmation({ action: 'all' }) }} disabled={busy !== null} className="gap-2 lg:shrink-0">
              <Trash2 size={18} />
              全部清空
            </Button>
          </div>
        </div>
      </section>

      {notice && (
        <div className={`mt-4 flex items-start gap-2 rounded-card border px-4 py-3 text-sm ${notice.error ? 'border-[var(--danger)] text-[var(--danger)]' : 'border-[var(--accent)] text-[var(--accent)]'}`} role="status">
          {notice.error ? <AlertCircle size={18} className="shrink-0 mt-0.5" /> : <CheckCircle2 size={18} className="shrink-0 mt-0.5" />}
          <span>{notice.text}</span>
        </div>
      )}

      {dialog && (
        <div className="fixed z-50 flex items-center justify-center px-5" style={{ inset: 0 }} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description">
          <div className="absolute bg-black/30 animate-[fadeIn_200ms_ease-out]" style={{ inset: 0 }} />
          <div className="relative w-full max-w-sm rounded-card bg-surface p-5 shadow-[var(--shadow-float)] animate-[fadeInUp_180ms_ease-out]">
            <h2 id="confirm-title" className="text-lg font-semibold text-[var(--text)]">{dialog.title}</h2>
            <p id="confirm-description" className="text-sm text-[var(--text-muted)] mt-2 mb-5">{dialog.description}</p>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="secondary" onClick={() => setConfirmation(null)} disabled={busy !== null} autoFocus>取消</Button>
              <Button variant={confirmation?.action === 'sample' ? 'primary' : 'danger'} onClick={handleConfirm} disabled={busy !== null} className="gap-2">
                {busy && <Loader2 size={18} className="animate-spin" />}
                {busy ? '正在处理…' : dialog.confirm}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
