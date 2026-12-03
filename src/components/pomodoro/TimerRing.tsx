import { useTimerStore, MODE_COLORS, MODE_MINUTES } from '@/stores/useTimerStore'

interface TimerRingProps {
  size?: number
}

/**
 * 番茄钟大环
 * 运行时 ±1.5% 呼吸动画（通过 scale 实现）
 * 中心显示剩余时间（56px / tabular-nums）
 */
export function TimerRing({ size = 240 }: TimerRingProps) {
  const remainingSec = useTimerStore((s) => s.remainingSec)
  const mode = useTimerStore((s) => s.mode)
  const status = useTimerStore((s) => s.status)

  const minutes = Math.floor(remainingSec / 60)
  const seconds = remainingSec % 60
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  // 环表示「剩余时间」：待机时是满环，随时间收缩，待机也能看到完整圆环
  const totalSec = MODE_MINUTES[mode] * 60
  const progress = totalSec > 0 ? remainingSec / totalSec : 0

  // 圆参数
  const strokeWidth = 8
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - progress)

  const color = MODE_COLORS[mode]
  const breathing = status === 'running'

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
      role="timer"
      aria-live="off"
      aria-label={`${modeLabel(mode)}剩余 ${minutes} 分 ${seconds} 秒`}
    >
      <svg
        width={size}
        height={size}
        aria-hidden="true"
        className={breathing ? 'animate-[breathe_4s_ease-in-out_infinite]' : ''}
      >
        {/* 底环 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--surface-2)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* 进度环 */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 1s linear' }}
        />
      </svg>

      {/* 中心时间 */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-light tabular-nums text-[56px] leading-none"
          style={{ color }}
          aria-hidden="true"
        >
          {timeStr}
        </span>
        <span className="text-[13px] text-[var(--text-muted)] mt-2 font-medium uppercase tracking-[0.08em]">
          {modeLabel(mode)}
        </span>
      </div>
    </div>
  )
}

function modeLabel(mode: string): string {
  switch (mode) {
    case 'focus': return '专注'
    case 'shortBreak': return '短休'
    case 'longBreak': return '长休'
    default: return ''
  }
}
