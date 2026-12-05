import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import type { LucideIcon } from 'lucide-react'

interface PlaceholderPageProps {
  title: string
  icon: LucideIcon
  description: string
}

export function PlaceholderPage({ title, icon: Icon, description }: PlaceholderPageProps) {
  return (
    <div className="content-max">
      <EmptyState
        icon={<Icon size={48} strokeWidth={1.5} />}
        title={title}
        description={description}
        action={
          <Button variant="secondary" size="sm" disabled>
            即将推出
          </Button>
        }
      />
    </div>
  )
}
