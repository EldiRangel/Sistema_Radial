import { formatClock, formatDateLabel } from '@shared/utils/format'
import { useClock } from '../../hooks/useClock'
import { StatusBadge } from '../ui/StatusBadge'

interface TopbarProps {
  title: string
  description: string
}

export function Topbar({ title, description }: TopbarProps) {
  const now = useClock()

  return (
    <header className="topbar">
      <div className="topbar__title">
        <span className="topbar__breadcrumb">RadioFlow / {title}</span>
        <strong>{description}</strong>
      </div>

      <div className="topbar__meta">
        <div className="topbar__clock">
          <span>{formatDateLabel(now)}</span>
          <strong>{formatClock(now)}</strong>
        </div>
        <StatusBadge tone="neutral">
          <span className="status-dot status-dot--muted" />
          Fuera del aire
        </StatusBadge>
      </div>
    </header>
  )
}
