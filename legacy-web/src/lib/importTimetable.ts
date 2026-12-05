/**
 * 课表文本解析
 * 把粘贴进来的课程文本按行拆成「一个时段」的候选记录，交给校对表确认后再写库。
 * 只做启发式提取，不追求猜中所有格式；识别不出的行会原样列出原因。
 */

export type WeekParity = 'all' | 'odd' | 'even'

export interface ImportRow {
  /** 本地行标识，仅用于校对表的增删改 */
  key: string
  name: string
  /** 1=周一 ... 7=周日 */
  dayOfWeek: number
  startPeriod: number
  endPeriod: number
  startWeek: number
  endWeek: number
  parity: WeekParity
  location: string
  teacher: string
  /** 自动修正过的字段提示，例如节次超出配置 */
  issues: string[]
}

export interface SkippedLine {
  line: number
  text: string
  reason: string
}

export interface ParseResult {
  rows: ImportRow[]
  skipped: SkippedLine[]
  duplicates: number
}

export interface ParseOptions {
  /** 学期总周数 */
  totalWeeks: number
  /** 当前配置的节数上限 */
  maxPeriod: number
}

export const WEEKDAY_LABELS = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日']

export const PARITY_LABELS: { value: WeekParity; label: string }[] = [
  { value: 'all', label: '每周' },
  { value: 'odd', label: '单周' },
  { value: 'even', label: '双周' },
]

/** 粘贴示例：制表符分隔是最稳的格式，也兼容空格分隔 */
export const SAMPLE_TEXT = [
  '高等数学\t周一\t1-2节\t1-16周\t教A301\t王老师',
  '大学英语\t周三\t3-4节\t1-16周\t外语楼305\t李老师',
  '数据结构\t周五\t5-6节\t1-16周\t实验楼102\t张老师',
].join('\n')

const WEEKDAY_CHARS: Record<string, number> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  日: 7,
  天: 7,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
}

const PERIOD_RE = /(?:第)?\s*(\d{1,2})\s*(?:(?:-|~|至|到|,)\s*(\d{1,2})\s*)?节/g
const WEEK_RANGE_RE = /(?:第)?\s*(\d{1,2})\s*(?:-|~|至|到)\s*(\d{1,2})\s*周/g
const WEEK_SINGLE_RE = /(?:第)?\s*(\d{1,2})\s*周/g
// 单独用来定位周次在原始行里的位置，不受摘除顺序影响
const WEEK_RANGE_PROBE = /(?:第)?\s*(\d{1,2})\s*(?:-|~|至|到)\s*(\d{1,2})\s*周/
const WEEK_SINGLE_PROBE = /(?:第)?\s*(\d{1,2})\s*周/
// 星期后面必须是紧邻的汉字或数字，避免把「1-16周 1-2节」里的「周 1」误判成周一
const WEEKDAY_RE = /(?:星期|礼拜|周)([一二三四五六日天1-7])/g

const HEADER_HINTS = ['课程名称', '课程名', '节次', '周次', '上课地点', '任课教师', '教师', '地点', '星期']

const LOCATION_HINTS = /楼|馆|室|场|中心|机房|实验|校区|线上|网课|会议|教室/
const TEACHER_HINTS = /老师|教师|教授|讲师|助教/
const CHINESE_NAME_RE = /^[\u4e00-\u9fa5]{2,4}$/

/** 全角数字、破折号、逗号和括号统一成半角，减少正则分支 */
function normalize(line: string): string {
  return line
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[－—–~～]/g, '-')
    .replace(/[，、]/g, ',')
    .replace(/[；]/g, ';')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/\u3000/g, ' ')
}

/**
 * 用正则从文本里摘出片段，命中处替换成空格
 * replace 回调末尾两个参数是 offset 与原字符串，这里只保留捕获组和位置
 */
function consume(
  text: string,
  pattern: RegExp,
  onMatch: (groups: string[], offset: number) => void,
): string {
  return text.replace(pattern, (_match: string, ...rest: unknown[]) => {
    const groups = rest.slice(0, -2) as string[]
    const offset = rest[rest.length - 2] as number
    onMatch(groups, offset)
    return ' '
  })
}

/** 表头行：没有数字，且命中两个以上字段名 */
function isHeader(line: string): boolean {
  if (/\d/.test(line)) return false
  const hits = HEADER_HINTS.filter((hint) => line.includes(hint)).length
  return hits >= 2
}

/** 单双周只认周次附近的字样，避免课程名里的「单片机」被误判 */
function detectParity(line: string, weekMatch: { offset: number; length: number } | null): WeekParity {
  const window = weekMatch
    ? line.slice(weekMatch.offset, weekMatch.offset + weekMatch.length + 8)
    : line
  if (/单双/.test(window)) return 'all'
  if (/单/.test(window)) return 'odd'
  if (/双/.test(window)) return 'even'
  return 'all'
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * OCR 常把「教A301」拆成「教 A301」，
 * 把单独的地点字和后面的编号拼回一个词
 */
function joinLocationTokens(tokens: string[]): string[] {
  const result: string[] = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    const next = tokens[i + 1]
    if (/^[教楼馆室场]$/.test(token) && next && /[A-Za-z0-9]/.test(next)) {
      result.push(token + next)
      i++
      continue
    }
    result.push(token)
  }
  return result
}

/**
 * 把课程名之后剩下的片段分成地点和教师
 * 先按「含数字/地点关键词」「教师称谓」捞强候选，再回退到普通词，
 * 避免裸「教」抢占地点导致后面的 A301 被丢弃
 */
function splitLocationAndTeacher(tokens: string[]): { location: string; teacher: string } {
  const entries = tokens.map((text) => ({
    text,
    locationLike: LOCATION_HINTS.test(text) || /\d/.test(text),
    teacherLike: TEACHER_HINTS.test(text),
    nameLike: CHINESE_NAME_RE.test(text),
  }))
  const used = new Set<number>()

  let locationIndex = entries.findIndex((entry) => entry.locationLike)
  if (locationIndex >= 0) used.add(locationIndex)

  let teacherIndex = entries.findIndex((entry, index) => !used.has(index) && entry.teacherLike)
  if (teacherIndex < 0) {
    teacherIndex = entries.findIndex((entry, index) => !used.has(index) && entry.nameLike)
  }
  if (teacherIndex >= 0) used.add(teacherIndex)

  if (locationIndex < 0) {
    locationIndex = entries.findIndex((_, index) => !used.has(index))
  }

  return {
    location: locationIndex >= 0 ? entries[locationIndex].text : '',
    teacher: teacherIndex >= 0 ? entries[teacherIndex].text : '',
  }
}

/**
 * 解析课表文本
 * 支持的常见写法：制表符/逗号/空格分隔，周一或星期一，1-2节或第1-2节，1-16周或第1-16周(单)
 */
export function parseTimetableText(text: string, options: ParseOptions): ParseResult {
  const totalWeeks = Math.max(1, options.totalWeeks)
  const maxPeriod = Math.max(1, options.maxPeriod)

  const rows: ImportRow[] = []
  const skipped: SkippedLine[] = []
  const seen = new Set<string>()
  let duplicates = 0
  let keySeed = 0

  text.split(/\r?\n/).forEach((raw, index) => {
    const trimmed = raw.trim()
    if (!trimmed) return
    const line = normalize(trimmed)
    if (isHeader(line)) return

    // 先摘节次，再摘周次，最后摘星期，避免数字被前一个规则抢走
    const periodMatches: string[][] = []
    let rest = consume(line, PERIOD_RE, (groups) => periodMatches.push(groups))

    // 单双周只看周次附近的字样，避免课程名里的「单片机」被误判
    const probe = WEEK_RANGE_PROBE.exec(line) ?? WEEK_SINGLE_PROBE.exec(line)
    const parity = detectParity(line, probe ? { offset: probe.index, length: probe[0].length } : null)

    const weekMatches: string[][] = []
    rest = consume(rest, WEEK_RANGE_RE, (groups) => weekMatches.push(groups))
    if (weekMatches.length === 0) {
      rest = consume(rest, WEEK_SINGLE_RE, (groups) => weekMatches.push(groups))
    }
    // 周次后面常跟「(单)」「单周」，单独摘掉，避免被当成上课地点
    rest = consume(rest, /\((?:单双|单|双)\)|(?:^|\s)(?:单双|单|双)周?(?=\s|$)/g, () => {})

    const days = new Set<number>()
    rest = consume(rest, WEEKDAY_RE, (groups) => {
      const day = WEEKDAY_CHARS[groups[0]]
      if (day) days.add(day)
    })

    const weekRaw = weekMatches[0]

    const tokens = rest
      .split(/[\t,;|]+|\s+/)
      .map((token) => token.trim())
      .filter(Boolean)
    const name = tokens.shift() ?? ''
    const { location, teacher } = splitLocationAndTeacher(joinLocationTokens(tokens))

    if (!name) {
      skipped.push({ line: index + 1, text: trimmed, reason: '没有找到课程名' })
      return
    }
    if (days.size === 0) {
      skipped.push({ line: index + 1, text: trimmed, reason: '没有找到星期（如「周一」）' })
      return
    }
    const periodRaw = periodMatches[0]
    if (!periodRaw) {
      skipped.push({ line: index + 1, text: trimmed, reason: '没有找到节次（如「1-2节」）' })
      return
    }

    const rawStart = Number(periodRaw[0])
    const rawEnd = periodRaw[1] ? Number(periodRaw[1]) : rawStart
    const startPeriod = clamp(Math.min(rawStart, rawEnd), 1, maxPeriod)
    const endPeriod = clamp(Math.max(rawStart, rawEnd), 1, maxPeriod)

    const issues: string[] = []
    if (Math.min(rawStart, rawEnd) < 1 || Math.max(rawStart, rawEnd) > maxPeriod) {
      issues.push('节次超出当前配置，已调整')
    }

    let startWeek = 1
    let endWeek = totalWeeks
    if (weekRaw) {
      const rawFrom = Number(weekRaw[0])
      const rawTo = weekRaw[1] ? Number(weekRaw[1]) : rawFrom
      startWeek = clamp(Math.min(rawFrom, rawTo), 1, totalWeeks)
      endWeek = clamp(Math.max(rawFrom, rawTo), 1, totalWeeks)
      if (Math.min(rawFrom, rawTo) < 1 || Math.max(rawFrom, rawTo) > totalWeeks) {
        issues.push('周次超出学期范围，已调整')
      }
    }

    for (const dayOfWeek of [...days].sort((a, b) => a - b)) {
      const signature = [
        name,
        dayOfWeek,
        startPeriod,
        endPeriod,
        startWeek,
        endWeek,
        parity,
        location,
        teacher,
      ].join('|')
      if (seen.has(signature)) {
        duplicates++
        continue
      }
      seen.add(signature)
      rows.push({
        key: `row-${keySeed++}`,
        name,
        dayOfWeek,
        startPeriod,
        endPeriod,
        startWeek,
        endWeek,
        parity,
        location,
        teacher,
        issues,
      })
    }
  })

  rows.sort(
    (a, b) =>
      a.dayOfWeek - b.dayOfWeek ||
      a.startPeriod - b.startPeriod ||
      a.name.localeCompare(b.name, 'zh'),
  )

  return { rows, skipped, duplicates }
}

/** 周次范围 + 单双周 → 具体周次数组；覆盖全学期时返回 undefined，表示每周都上 */
export function buildWeekArray(
  row: Pick<ImportRow, 'startWeek' | 'endWeek' | 'parity'>,
  totalWeeks: number,
): number[] | undefined {
  const from = Math.max(1, Math.min(row.startWeek, row.endWeek))
  const to = Math.min(totalWeeks, Math.max(row.startWeek, row.endWeek))
  if (row.parity === 'all' && from === 1 && to >= totalWeeks) return undefined
  const list: number[] = []
  for (let week = from; week <= to; week++) {
    if (row.parity === 'odd' && week % 2 === 0) continue
    if (row.parity === 'even' && week % 2 === 1) continue
    list.push(week)
  }
  return list
}
