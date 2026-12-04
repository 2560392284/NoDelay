import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ClipboardPaste,
  ImagePlus,
  Loader2,
  RotateCcw,
  ScanText,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { db } from '@/db/schema'
import type { Course } from '@/db/schema'
import { useSemester } from '@/db/repositories/queries'
import { usePeriods } from '@/lib/periods'
import { COURSE_COLOR_KEYS } from '@/lib/colors'
import { describeOcrError, recognizeTimetableImage } from '@/lib/ocr'
import type { OcrProgress } from '@/lib/ocr'
import {
  PARITY_LABELS,
  SAMPLE_TEXT,
  WEEKDAY_LABELS,
  buildWeekArray,
  parseTimetableText,
} from '@/lib/importTimetable'
import type { ImportRow, SkippedLine, WeekParity } from '@/lib/importTimetable'

type Step = 'input' | 'review' | 'done'

interface ImportSummary {
  courses: number
  sessions: number
  duplicates: number
}

const inputClass =
  'w-full h-9 px-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px]'

function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">{label}</span>
      {children}
    </label>
  )
}

/** 一条待校对记录：课程名单独一行，其余字段两行铺开 */
function RowCard({
  row,
  maxPeriod,
  totalWeeks,
  onChange,
  onRemove,
}: {
  row: ImportRow
  maxPeriod: number
  totalWeeks: number
  onChange: (patch: Partial<ImportRow>) => void
  onRemove: () => void
}) {
  const periodOptions = Array.from({ length: maxPeriod }, (_, i) => i + 1)

  return (
    <div className="rounded-card border border-[var(--border)] bg-surface p-3">
      <div className="flex items-start gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <Field label="课程名">
            <input
              value={row.name}
              onChange={(e) => onChange({ name: e.target.value })}
              aria-label="课程名"
              className={inputClass}
            />
          </Field>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`删除「${row.name || '未命名'}」这条记录`}
          className="mt-[18px] w-9 h-9 shrink-0 rounded-btn flex items-center justify-center text-[var(--text-faint)] hover:text-[var(--danger)] hover:bg-[var(--surface-2)] transition-colors"
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
        <Field label="星期">
          <select
            value={row.dayOfWeek}
            onChange={(e) => onChange({ dayOfWeek: Number(e.target.value) })}
            aria-label="星期"
            className={inputClass}
          >
            {WEEKDAY_LABELS.slice(1).map((label, index) => (
              <option key={label} value={index + 1}>{label}</option>
            ))}
          </select>
        </Field>
        <Field label="开始节">
          <select
            value={row.startPeriod}
            onChange={(e) => {
              const startPeriod = Number(e.target.value)
              onChange({ startPeriod, endPeriod: Math.max(startPeriod, row.endPeriod) })
            }}
            aria-label="开始节次"
            className={inputClass}
          >
            {periodOptions.map((period) => (
              <option key={period} value={period}>第 {period} 节</option>
            ))}
          </select>
        </Field>
        <Field label="结束节">
          <select
            value={row.endPeriod}
            onChange={(e) => {
              const endPeriod = Number(e.target.value)
              onChange({ endPeriod, startPeriod: Math.min(endPeriod, row.startPeriod) })
            }}
            aria-label="结束节次"
            className={inputClass}
          >
            {periodOptions.map((period) => (
              <option key={period} value={period}>第 {period} 节</option>
            ))}
          </select>
        </Field>
        <Field label="起始周">
          <input
            type="number"
            min={1}
            max={totalWeeks}
            value={row.startWeek}
            onChange={(e) => {
              const startWeek = Number(e.target.value)
              if (!Number.isFinite(startWeek)) return
              onChange({ startWeek: Math.min(Math.max(1, startWeek), totalWeeks) })
            }}
            aria-label="起始周"
            className={inputClass}
          />
        </Field>
        <Field label="结束周">
          <input
            type="number"
            min={1}
            max={totalWeeks}
            value={row.endWeek}
            onChange={(e) => {
              const endWeek = Number(e.target.value)
              if (!Number.isFinite(endWeek)) return
              onChange({ endWeek: Math.min(Math.max(1, endWeek), totalWeeks) })
            }}
            aria-label="结束周"
            className={inputClass}
          />
        </Field>
        <Field label="周次规律">
          <select
            value={row.parity}
            onChange={(e) => onChange({ parity: e.target.value as WeekParity })}
            aria-label="周次规律"
            className={inputClass}
          >
            {PARITY_LABELS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-2 mt-2">
        <Field label="地点">
          <input
            value={row.location}
            onChange={(e) => onChange({ location: e.target.value })}
            aria-label="地点"
            placeholder="可留空"
            className={inputClass}
          />
        </Field>
        <Field label="教师">
          <input
            value={row.teacher}
            onChange={(e) => onChange({ teacher: e.target.value })}
            aria-label="教师"
            placeholder="可留空"
            className={inputClass}
          />
        </Field>
      </div>

      {row.issues.length > 0 && (
        <div className="mt-2 flex items-start gap-1.5 text-[12px] text-[var(--danger)]">
          <AlertCircle size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{row.issues.join('；')}</span>
        </div>
      )}
    </div>
  )
}

function SummaryChip({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-btn bg-[var(--surface-2)] px-3 py-2">
      <div className="text-[16px] font-semibold text-[var(--text)] tabular-nums leading-tight">{value}</div>
      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{label}</div>
    </div>
  )
}

export default function Import() {
  const semester = useSemester()
  const periods = usePeriods()
  const [step, setStep] = useState<Step>('input')
  const [mode, setMode] = useState<'text' | 'image'>('text')
  const [text, setText] = useState('')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [skipped, setSkipped] = useState<SkippedLine[]>([])
  const [duplicates, setDuplicates] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [summary, setSummary] = useState<ImportSummary | null>(null)

  // 截图识别
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null)
  const [ocrError, setOcrError] = useState<string | null>(null)

  // 换图或离开页面时释放预览地址
  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
  }, [imageUrl])

  const courseCount = useMemo(() => new Set(rows.map((row) => row.name.trim()).filter(Boolean)).size, [rows])

  if (!semester) {
    return (
      <div className="content-max">
        <h1 className="text-2xl font-bold mb-2">导入课表</h1>
        <p className="text-[var(--text-muted)] text-sm">正在读取课表设置…</p>
      </div>
    )
  }

  function handleParse() {
    setError(null)
    const result = parseTimetableText(text, {
      totalWeeks: semester!.totalWeeks,
      maxPeriod: periods.length,
    })
    if (result.rows.length === 0) {
      setRows([])
      setSkipped(result.skipped)
      setDuplicates(0)
      setError(
        result.skipped.length > 0
          ? '没有解析出可导入的记录，请对照下方原因调整文本格式。'
          : '没有解析出记录，请先粘贴课表文本。',
      )
      return
    }
    setRows(result.rows)
    setSkipped(result.skipped)
    setDuplicates(result.duplicates)
    setStep('review')
    window.scrollTo(0, 0)
  }

  function handleImageSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setOcrError('请选择图片文件')
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      setOcrError('图片超过 12MB，请先压缩或裁剪后再试')
      return
    }
    setOcrError(null)
    setNotice(null)
    setOcrProgress(null)
    setImageFile(file)
    setImageUrl(URL.createObjectURL(file))
  }

  async function handleOcr() {
    if (!imageFile || ocrBusy) return
    setOcrBusy(true)
    setOcrError(null)
    setNotice(null)
    setOcrProgress({ label: '准备识别', percent: 0 })
    try {
      const recognized = await recognizeTimetableImage(imageFile, setOcrProgress)
      const cleaned = recognized.trim()
      if (!cleaned) {
        setOcrError('没有识别出文字，换一张文字更清晰、分辨率更高的截图试试')
        return
      }
      // 识别结果先落到文本框，人工核对后再走解析，避免把 OCR 错位直接写进课表
      setText(cleaned)
      setMode('text')
      setNotice(`已识别 ${cleaned.length} 个字符，请核对文本后点「解析文本」`)
      window.scrollTo(0, 0)
    } catch (err) {
      setOcrError(describeOcrError(err))
    } finally {
      setOcrBusy(false)
      setOcrProgress(null)
    }
  }

  function updateRow(key: string, patch: Partial<ImportRow>) {    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((row) => row.key !== key))
  }

  function backToInput() {
    setStep('input')
    setError(null)
    window.scrollTo(0, 0)
  }

  async function handleImport() {
    if (!semester || saving) return
    const validRows = rows.filter((row) => row.name.trim())
    if (validRows.length === 0) {
      setError('至少保留一条有课程名的记录')
      return
    }
    setSaving(true)
    setError(null)
    const now = new Date().toISOString()
    try {
      const result = await db.transaction('rw', [db.courses, db.courseSessions], async () => {
        const existing = await db.courses.toArray()
        const courseMap = new Map<string, Course>(existing.map((course) => [course.name, course]))
        let colorIndex = existing.length
        let newCourses = 0
        let newSessions = 0
        let duplicateSessions = 0

        for (const row of validRows) {
          const name = row.name.trim()
          let course = courseMap.get(name)
          if (!course) {
            const id = await db.courses.add({
              semesterId: semester!.id!,
              name,
              color: COURSE_COLOR_KEYS[colorIndex % COURSE_COLOR_KEYS.length],
              weekMode: 'everyWeek',
              createdAt: now,
              updatedAt: now,
            })
            colorIndex++
            const created = await db.courses.get(id)
            if (!created) continue
            course = created
            courseMap.set(name, created)
            newCourses++
          }
          const courseId = course.id!
          const weeks = buildWeekArray(row, semester!.totalWeeks)
          const existingSessions = await db.courseSessions.where('courseId').equals(courseId).toArray()
          const isDuplicate = existingSessions.some(
            (session) =>
              session.dayOfWeek === row.dayOfWeek &&
              session.startPeriod === row.startPeriod &&
              session.endPeriod === row.endPeriod &&
              JSON.stringify(session.weeks ?? null) === JSON.stringify(weeks ?? null) &&
              (session.location ?? '') === row.location.trim() &&
              (session.teacher ?? '') === row.teacher.trim(),
          )
          if (isDuplicate) {
            duplicateSessions++
            continue
          }
          await db.courseSessions.add({
            courseId,
            dayOfWeek: row.dayOfWeek,
            startPeriod: row.startPeriod,
            endPeriod: row.endPeriod,
            weeks,
            location: row.location.trim() || undefined,
            teacher: row.teacher.trim() || undefined,
            createdAt: now,
            updatedAt: now,
          })
          newSessions++
        }

        return { courses: newCourses, sessions: newSessions, duplicates: duplicateSessions }
      })
      setSummary(result)
      setStep('done')
      window.scrollTo(0, 0)
    } catch (err) {
      setError(`导入失败：${err instanceof Error ? err.message : '请重试'}`)
    } finally {
      setSaving(false)
    }
  }

  function restart() {
    setText('')
    setRows([])
    setSkipped([])
    setDuplicates(0)
    setSummary(null)
    setError(null)
    setStep('input')
    window.scrollTo(0, 0)
  }

  return (
    <div className="content-max">
      <Link
        to="/timetable"
        className="inline-flex items-center gap-1 mb-3 text-[13px] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
      >
        <ChevronLeft size={15} aria-hidden="true" />
        返回课表
      </Link>
      <h1 className="text-2xl font-bold mb-2">导入课表</h1>
      <p className="text-[var(--text-muted)] text-sm mb-6">
        粘贴课表文本或上传截图，解析后逐条校对，确认无误再写入课表
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-card border border-[var(--danger)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          <AlertCircle size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-card border border-[var(--accent)] px-4 py-3 text-sm text-[var(--accent)]"
        >
          <CheckCircle2 size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {step === 'input' && (
        <div className="space-y-4">
          <div className="flex gap-1 p-1 rounded-btn bg-[var(--surface-2)]" role="tablist" aria-label="导入方式">
            {[
              { value: 'text' as const, label: '粘贴文本', Icon: ClipboardPaste },
              { value: 'image' as const, label: '截图识别', Icon: ScanText },
            ].map(({ value, label, Icon }) => {
              const active = mode === value
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setMode(value)
                    setError(null)
                  }}
                  className={[
                    'flex-1 h-9 rounded-btn text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors',
                    active
                      ? 'bg-surface text-[var(--text)] shadow-[var(--shadow-float)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]',
                  ].join(' ')}
                >
                  <Icon size={15} aria-hidden="true" />
                  {label}
                </button>
              )
            })}
          </div>

          {mode === 'text' && (
          <section className="rounded-card border border-[var(--border)] bg-surface p-5">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
                <ClipboardPaste size={20} className="text-[var(--accent)]" />
              </div>
              <div>
                <h2 className="font-semibold text-[var(--text)]">粘贴课表文本</h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  每行代表一门课的一个时段，字段之间用制表符、逗号或空格隔开即可
                </p>
              </div>
            </div>

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={10}
              aria-label="课表文本"
              placeholder={'例如：\n高等数学\t周一\t1-2节\t1-16周\t教A301\t王老师'}
              className="w-full rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none p-3 text-[13px] leading-relaxed font-mono resize-y"
            />

            <div className="mt-3 rounded-btn bg-[var(--surface-2)] px-3 py-3 text-[12px] leading-relaxed text-[var(--text-muted)]">
              <div className="font-medium text-[var(--text)] mb-1">支持的写法</div>
              <div>星期：周一 / 星期一 / 礼拜一，一行写多个星期会拆成多条</div>
              <div>节次：1-2节 / 第1-2节 / 1,2节</div>
              <div>周次：1-16周 / 第1-16周 / 5周；单双周写成 1-16周(单)</div>
              <div>地点和教师：放在最后，按是否包含数字或「楼/室/馆」「老师/教授」区分</div>
              <div className="mt-1">没写周次时按整学期处理；同名课程会合并到已有课程，完全相同的时段自动跳过。</div>
            </div>

            <div className="flex flex-wrap gap-2 mt-4">
              <Button onClick={handleParse} disabled={!text.trim()} className="gap-2">
                <Upload size={17} aria-hidden="true" />
                解析文本
              </Button>
              <Button variant="ghost" onClick={() => setText(SAMPLE_TEXT)} className="gap-2">
                填入示例
              </Button>
            </div>
          </section>
          )}

          {mode === 'image' && (
            <section className="rounded-card border border-[var(--border)] bg-surface p-5">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 shrink-0 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
                  <ImagePlus size={20} className="text-[var(--accent)]" />
                </div>
                <div>
                  <h2 className="font-semibold text-[var(--text)]">上传课表截图</h2>
                  <p className="text-sm text-[var(--text-muted)] mt-1">
                    识别结果会先填进文本框，核对后再解析；首次识别需联网下载约 5MB 中文语言包
                  </p>
                </div>
              </div>

              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                aria-label="课表截图"
                className="sr-only"
                onChange={handleImageSelect}
              />

              {imageUrl ? (
                <div className="rounded-card border border-[var(--border)] bg-[var(--surface-2)] p-2">
                  <img
                    src={imageUrl}
                    alt="待识别的课表截图"
                    className="w-full max-h-64 object-contain rounded-btn"
                  />
                  <div className="flex justify-end mt-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={ocrBusy}
                    >
                      重新选择
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full h-36 rounded-card border border-dashed border-[var(--border)] bg-[var(--surface-2)] flex flex-col items-center justify-center gap-2 text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                >
                  <ImagePlus size={26} strokeWidth={1.5} aria-hidden="true" />
                  <span className="text-[13px]">选择课表截图</span>
                </button>
              )}

              {ocrProgress && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)] mb-1">
                    <span>{ocrProgress.label}</span>
                    <span className="tabular-nums">{ocrProgress.percent}%</span>
                  </div>
                  <div
                    className="h-1.5 rounded-tag bg-[var(--surface-2)] overflow-hidden"
                    role="progressbar"
                    aria-label="识别进度"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={ocrProgress.percent}
                  >
                    <div
                      className="h-full bg-[var(--accent)] transition-[width] duration-300"
                      style={{ width: `${ocrProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              {ocrError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-btn border border-[var(--danger)] px-3 py-2 text-[13px] text-[var(--danger)]"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{ocrError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-4">
                <Button onClick={handleOcr} disabled={!imageFile || ocrBusy} className="gap-2">
                  {ocrBusy
                    ? <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                    : <ScanText size={17} aria-hidden="true" />}
                  {ocrBusy ? '正在识别…' : '识别文字'}
                </Button>
                {imageFile && !ocrBusy && (
                  <span className="text-[12px] text-[var(--text-muted)]">识别完会自动切到文本框</span>
                )}
              </div>

              <p className="text-xs text-[var(--text-muted)] mt-3 leading-relaxed">
                课表是表格，OCR 按行读取时列可能被打散，汉字之间的多余空格会自动合并。识别完请检查每行是否都有星期和节次，缺的补上再解析。
              </p>
            </section>
          )}

          {skipped.length > 0 && (
            <SkippedPanel skipped={skipped} />
          )}
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <SummaryChip value={courseCount} label="门课程" />
            <SummaryChip value={rows.length} label="个时段" />
            <SummaryChip value={duplicates} label="条重复已合并" />
          </div>

          {skipped.length > 0 && <SkippedPanel skipped={skipped} />}

          <div className="space-y-2">
            {rows.map((row) => (
              <RowCard
                key={row.key}
                row={row}
                maxPeriod={periods.length}
                totalWeeks={semester.totalWeeks}
                onChange={(patch) => updateRow(row.key, patch)}
                onRemove={() => removeRow(row.key)}
              />
            ))}
          </div>

          {rows.length === 0 && (
            <p className="text-center text-sm text-[var(--text-muted)] py-8">记录都删掉了，返回上一步重新解析吧</p>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end pt-1">
            <Button variant="ghost" onClick={backToInput} className="gap-2">
              <RotateCcw size={16} aria-hidden="true" />
              返回修改文本
            </Button>
            <Button onClick={handleImport} disabled={rows.length === 0 || saving} className="gap-2">
              {saving ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}
              {saving ? '正在导入…' : `导入 ${rows.length} 个时段`}
            </Button>
          </div>
        </div>
      )}

      {step === 'done' && summary && (
        <section className="rounded-card border border-[var(--border)] bg-surface p-6 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-[var(--accent-soft)] flex items-center justify-center mb-4">
            <CheckCircle2 size={28} className="text-[var(--accent)]" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-[var(--text)] mb-2">导入完成</h2>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            新增 {summary.courses} 门课程、{summary.sessions} 个上课时段
            {summary.duplicates > 0 ? `，${summary.duplicates} 个已存在的时段已跳过` : ''}。
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center mt-6">
            <Link
              to="/timetable"
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-btn bg-accent text-[var(--surface)] text-[15px] font-medium hover:opacity-90 transition-opacity"
            >
              去课表看看
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Button variant="secondary" onClick={restart}>
              继续导入
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}

/** 解析失败的行原样列出，方便对照修改 */
function SkippedPanel({ skipped }: { skipped: SkippedLine[] }) {
  return (
    <section className="rounded-card border border-[var(--border)] bg-surface p-4">
      <div className="flex items-center gap-2 mb-2">
        <AlertCircle size={16} className="text-[var(--danger)]" aria-hidden="true" />
        <span className="text-[13px] font-semibold text-[var(--text)]">有 {skipped.length} 行没有识别</span>
      </div>
      <ul className="space-y-1.5">
        {skipped.map((item) => (
          <li key={`${item.line}-${item.text}`} className="text-[12px] text-[var(--text-muted)] leading-relaxed">
            <span className="tabular-nums text-[var(--text-faint)] mr-1">第 {item.line} 行</span>
            {item.reason}
            <span className="block truncate text-[var(--text-faint)]">{item.text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
