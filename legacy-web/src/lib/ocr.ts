/**
 * 课表截图 OCR
 * 懒加载 tesseract.js，避免把识别库打进首屏；首次识别会从 CDN 下载
 * worker、wasm 核心和 chi_sim 语言包（约 5MB），之后由浏览器缓存。
 */

/** 识别进度：当前阶段的中文说明与整体百分比 */export interface OcrProgress {
  label: string
  percent: number
}

/** 各阶段在整体进度里的区间，避免多个阶段各自从 0 开始时进度条来回跳 */
const STATUS_STEPS: { status: string; label: string; from: number; to: number }[] = [
  { status: 'loading tesseract core', label: '加载识别引擎', from: 0, to: 15 },
  { status: 'initializing tesseract', label: '初始化识别引擎', from: 15, to: 25 },
  { status: 'loading language traineddata', label: '下载中文语言包', from: 25, to: 55 },
  { status: 'initializing api', label: '准备识别', from: 55, to: 60 },
  { status: 'recognizing text', label: '识别文字', from: 60, to: 100 },
]

/** 把 tesseract 的阶段进度换算成一条不回退的整体进度 */
export function describeOcrProgress(status: string, progress: number): OcrProgress {
  const ratio = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0))
  const step = STATUS_STEPS.find((item) => item.status === status)
  if (!step) return { label: '正在处理', percent: Math.round(ratio * 100) }
  return {
    label: step.label,
    percent: Math.round(step.from + (step.to - step.from) * ratio),
  }
}

const CJK_CHAR = /^[\u4e00-\u9fa5]$/
const SINGLE_ALNUM = /^[A-Za-z0-9]$/
/** 不含汉字、字母、数字的片段只起分隔作用，不参与合并（保留 - 和 ~ 作为区间连接符） */
const PUNCT_ONLY = /^[^\u4e00-\u9fa5A-Za-z0-9]+$/
const RANGE_CONNECTOR = /^[-~]$/

/** 合并后的长片段里，如果尾部是教师名，就把「课程名 + 教师」拆开 */
const TEACHER_TAIL = /^(.{2,})([\u4e00-\u9fa5]{1,2}(?:老师|教师|教授|讲师|助教))$/
/** 尾部是带数字的上课地点，如「教A301」「主楼301」「一教101」 */
const LOCATION_TAIL = /^(.{2,}?)((?:[一二三四五六七八九十A-Za-z]?(?:楼|馆|室|场|中心|机房)|教[一二三四五六七八九十]?)\S*\d\S*)$/
/** 尾部只有一个地点字，等后面的 A301 之类拼上来 */
const LOCATION_CHAR_TAIL = /^(.{2,}?)([教楼馆室场])$/
/** 尾部是星期，避免「高等数学周一」粘成一段 */
const WEEKDAY_TAIL = /^(.{2,}?)((?:星期|礼拜|周)[一二三四五六日天1-7].*)$/

/** 把一段连续汉字按「教师 / 地点 / 星期」的边界重新拆开 */
function splitCjkRun(run: string): string[] {
  const teacher = run.match(TEACHER_TAIL)
  if (teacher) return [...splitCjkRun(teacher[1]), teacher[2]]
  const location = run.match(LOCATION_TAIL)
  if (location) return [...splitCjkRun(location[1]), location[2]]
  const weekday = run.match(WEEKDAY_TAIL)
  if (weekday) return [...splitCjkRun(weekday[1]), weekday[2]]
  const locationChar = run.match(LOCATION_CHAR_TAIL)
  if (locationChar) return [...splitCjkRun(locationChar[1]), locationChar[2]]
  return [run]
}

/**
 * 中文 OCR 常把每个汉字、每个数字都识别成独立片段（「高 等 数 学」「A 3 0 1」）。
 * 这里合并连续的「单字片段」，再按教师、地点、星期等字段边界拆回多个词，
 * 尽量还原原始排版，减少后续解析把字段粘错。
 */
export function normalizeOcrText(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((line) => {
      const tokens = line
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim()
        .split(' ')
        .filter(Boolean)
      const merged: string[] = []
      let cjkRun = ''
      let alnumRun = ''
      let alnumHasLetter = false
      const flushCjk = () => {
        if (cjkRun) {
          merged.push(...splitCjkRun(cjkRun))
          cjkRun = ''
        }
      }
      const flushAlnum = () => {
        if (!alnumRun) return
        // 三个以上连续数字（房间号 301）或含字母（A301）才合并，
        // 两个数字更可能是两个独立字段（如 1 2），保持分开
        if (alnumRun.length >= 3 || alnumHasLetter) merged.push(alnumRun)
        else merged.push(...alnumRun.split(''))
        alnumRun = ''
        alnumHasLetter = false
      }
      for (const token of tokens) {
        if (PUNCT_ONLY.test(token)) {
          flushCjk()
          flushAlnum()
          if (RANGE_CONNECTOR.test(token)) merged.push(token)
          continue
        }
        if (token.length === 1 && CJK_CHAR.test(token)) {
          flushAlnum()
          cjkRun += token
          continue
        }
        if (token.length === 1 && SINGLE_ALNUM.test(token)) {
          flushCjk()
          alnumRun += token
          alnumHasLetter = alnumHasLetter || /[A-Za-z]/.test(token)
          continue
        }
        flushCjk()
        flushAlnum()
        merged.push(token)
      }
      flushCjk()
      flushAlnum()
      return merged.join(' ')
    })
    .filter(Boolean)
    .join('\n')
}

/** 网络或图片问题给出可操作的提示，其余保持笼统 */
export function describeOcrError(error: unknown): string {
  const message = error instanceof Error ? error.message : ''
  if (/fetch|network|Failed to load|NetworkError|CORS/i.test(message)) {
    return '下载识别资源失败，请检查网络后重试（首次需要联网下载中文语言包）'
  }
  if (/image|图片/i.test(message)) {
    return '图片读取失败，请换一张截图试试'
  }
  return '识别失败，请重试'
}

type OcrWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>

let workerPromise: Promise<OcrWorker> | null = null
let progressHandler: ((progress: OcrProgress) => void) | null = null

async function getWorker(): Promise<OcrWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js')
      const worker = await createWorker('chi_sim', 1, {
        logger: (info) => progressHandler?.(describeOcrProgress(info.status, info.progress)),
      })
      // 保留词间空格，方便后面按列拆字段
      await worker.setParameters({ preserve_interword_spaces: '1' })
      return worker
    })().catch((error) => {
      // 下载失败时清掉缓存，让用户可以直接重试
      workerPromise = null
      throw error
    })
  }
  return workerPromise
}

const MAX_SIDE = 2000

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new window.Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('图片读取失败'))
    }
    image.src = url
  })
}

/**
 * 转成画布再识别：超大截图先等比缩小，降低内存占用；
 * 透明背景先铺白，避免透明区域被当成黑色。
 */
async function prepareCanvas(file: File): Promise<HTMLCanvasElement> {
  const image = await loadImageElement(file)
  const width = image.naturalWidth || image.width
  const height = image.naturalHeight || image.height
  if (!width || !height) throw new Error('图片读取失败')
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('当前浏览器不支持图片处理')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** 识别一张课表截图，返回原始文字（表格列可能被打散，需要人工核对） */
export async function recognizeTimetableImage(
  file: File,
  onProgress?: (progress: OcrProgress) => void,
): Promise<string> {
  progressHandler = onProgress ?? null
  try {
    const canvas = await prepareCanvas(file)
    const worker = await getWorker()
    const result = await worker.recognize(canvas)
    return normalizeOcrText(result.data.text)
  } finally {
    progressHandler = null
  }
}
