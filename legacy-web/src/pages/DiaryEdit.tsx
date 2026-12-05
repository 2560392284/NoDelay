import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DiaryEditor } from '@/components/diary/DiaryEditor'
import { todayStr } from '@/lib/date'
import type { Diary } from '@/db/schema'

export default function DiaryEdit() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(true)
  const [diary] = useState<Diary | undefined>(undefined)

  const handleClose = () => {
    setOpen(false)
    navigate('/diary', { replace: true })
  }

  // 组件挂载后如果 open=false 了也确保跳转
  useEffect(() => {
    if (!open) navigate('/diary', { replace: true })
  }, [open, navigate])

  return (
    <DiaryEditor
      open={open}
      onClose={handleClose}
      diary={diary}
      defaultDate={todayStr()}
    />
  )
}
