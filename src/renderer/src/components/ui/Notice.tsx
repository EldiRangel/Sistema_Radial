import { AlertTriangle, CheckCircle2, X } from 'lucide-react'
import type { ReactNode } from 'react'

interface NoticeProps {
  tone?: 'error' | 'success' | 'info'
  children: ReactNode
  onClose?: () => void
}

export function Notice({ tone = 'info', children, onClose }: NoticeProps) {
  const Icon = tone === 'success' ? CheckCircle2 : AlertTriangle
  return (
    <div
      className={`inline-alert inline-alert--${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon size={16} />
      <span>{children}</span>
      {onClose ? (
        <button
          className="icon-button icon-button--small"
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso"
        >
          <X size={15} />
        </button>
      ) : null}
    </div>
  )
}
