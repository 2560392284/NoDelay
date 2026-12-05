import { useAppStore } from '@/stores/useAppStore'

/**
 * 提醒通道：
 * 1. 页面内横幅 —— 只要页面开着就一定可见，不依赖任何权限；
 * 2. 系统通知 —— 需要用户授权，浏览器不支持或被拒绝时静默跳过；
 * 3. 提示音 —— 用 WebAudio 合成，不引入音频文件。
 *
 * 限制：Web 版无法在页面关闭后被唤醒，提醒只在应用打开期间触发。
 */

export interface ReminderPayload {
  title: string
  body?: string
  /** 同一个 tag 的系统通知会互相覆盖，避免堆积 */
  tag?: string
  /** 是否显示页面内横幅，默认 true */
  inApp?: boolean
}

const REMINDER_EVENT = 'nodelay:reminder'

/** 当前通知权限；浏览器不支持时返回 unsupported */
export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

/** 申请通知权限，必须在用户点击等手势中调用 */
export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

/** 发出一条约页面内提醒，由 ReminderBanner 监听 */
export function emitReminder(payload: ReminderPayload) {
  window.dispatchEvent(new CustomEvent<ReminderPayload>(REMINDER_EVENT, { detail: payload }))
}

export function onReminder(handler: (payload: ReminderPayload) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<ReminderPayload>).detail)
  window.addEventListener(REMINDER_EVENT, listener)
  return () => window.removeEventListener(REMINDER_EVENT, listener)
}

/** 发系统通知；优先走 Service Worker，移动端浏览器只允许这种方式 */
export async function showSystemNotification(payload: ReminderPayload): Promise<boolean> {
  if (notificationPermission() !== 'granted') return false
  const options: NotificationOptions = {
    body: payload.body,
    tag: payload.tag,
    icon: './favicon.svg',
  }
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration) {
      await registration.showNotification(payload.title, options)
      return true
    }
    new Notification(payload.title, options)
    return true
  } catch {
    return false
  }
}

// ========== 提示音 ==========

let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioContext) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    audioContext = new Ctor()
  }
  return audioContext
}

/** 在用户点击「开始专注」时调用，解锁浏览器对音频的限制 */
export function primeAudio() {
  const ctx = getAudioContext()
  if (ctx && ctx.state === 'suspended') void ctx.resume()
}

/** 两声短提示音 */
export function playChime() {
  const ctx = getAudioContext()
  if (!ctx) return
  if (ctx.state === 'suspended') void ctx.resume()

  const startAt = ctx.currentTime + 0.02
  ;[880, 1174.66].forEach((frequency, index) => {
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    const at = startAt + index * 0.2
    // 用极短的淡入淡出避免爆音
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.16, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35)
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start(at)
    oscillator.stop(at + 0.4)
  })
}

/** 统一入口：页面横幅 + 系统通知 + 可选提示音 */
export function fireReminder(payload: ReminderPayload, options: { sound?: boolean } = {}) {
  const { notificationsEnabled, soundEnabled } = useAppStore.getState()
  if (payload.inApp !== false) emitReminder(payload)
  if (notificationsEnabled) void showSystemNotification(payload)
  if (options.sound && soundEnabled) playChime()
}
