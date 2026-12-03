/**
 * 课程色板 —— 8 色低饱和、同明度
 * 课程块着色规则：
 *   底色 = 课程色 12% 不透明度
 *   左侧 3px 实色条 = 课程色
 *   课程名文字用正文色，课程色只做色条与块底色（原色文字对比度不足 4.5:1）
 */

export const COURSE_COLORS: Record<string, string> = {
  moss: '#5C8A72',    // 苔绿
  fog: '#6E8CA8',     // 雾蓝
  clay: '#B5795C',    // 陶土
  lotus: '#8C7CA0',   // 藕紫
  mustard: '#C09A4E', // 芥黄
  brick: '#B8787F',   // 砖粉
  slate: '#6E8888',   // 青灰
  apricot: '#C08A5A', // 杏橙
}

export const COURSE_COLOR_KEYS = Object.keys(COURSE_COLORS)

/** 色板 key → 可读名称（用于无障碍标签） */
export const COURSE_COLOR_LABELS: Record<string, string> = {
  moss: '苔绿',
  fog: '雾蓝',
  clay: '陶土',
  lotus: '藕紫',
  mustard: '芥黄',
  brick: '砖粉',
  slate: '青灰',
  apricot: '杏橙',
}

/** 随机取一个课程色 */
export function randomCourseColor(): string {
  const keys = COURSE_COLOR_KEYS
  return keys[Math.floor(Math.random() * keys.length)]
}

/** 根据课程色 key 生成：底色（12% 不透明） */
export function courseBg(key: string): string {
  const hex = COURSE_COLORS[key] ?? COURSE_COLORS.moss
  return hexWithAlpha(hex, 0.12)
}

/** 深色模式下底色用 20% */
export function courseBgDark(key: string): string {
  const hex = COURSE_COLORS[key] ?? COURSE_COLORS.moss
  return hexWithAlpha(hex, 0.20)
}

/**
 * 课程块实色背景
 * 在课程色基础上压暗，保证块内白色文字有足够对比度
 */
export function courseFill(key: string): string {
  const hex = COURSE_COLORS[key] ?? COURSE_COLORS.moss
  return shadeHex(hex, 0.74)
}

function shadeHex(hex: string, factor: number): string {
  const r = Math.round(parseInt(hex.slice(1, 3), 16) * factor)
  const g = Math.round(parseInt(hex.slice(3, 5), 16) * factor)
  const b = Math.round(parseInt(hex.slice(5, 7), 16) * factor)
  return `rgb(${r}, ${g}, ${b})`
}

function hexWithAlpha(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
