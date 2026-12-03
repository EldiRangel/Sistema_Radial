import {
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  LayoutGrid,
  RefreshCw,
  ShieldAlert
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ScheduleBlock, ScheduleItem } from '@shared/types/domain'
import { formatDuration } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { usePublishedSchedule } from '../hooks/useRadioFlowData'
import { countOverlaps, getIsoDayOfWeek, getWeekDates, WEEK_DAYS } from '../lib/week'

function ScheduleItemList({ items }: { items: ScheduleItem[] }) {
  return (
    <ul className="schedule-items">
      {items.map((item) => (
        <li key={item.id}>
          <span className="schedule-items__position">{item.position}</span>
          <span className="schedule-items__title">{item.title}</span>
          <span className="schedule-items__meta">{formatDuration(item.durationMs)}</span>
          {item.status === 'faltante' ? <StatusBadge tone="danger">Faltante</StatusBadge> : null}
        </li>
      ))}
    </ul>
  )
}

function ScheduleCard({ block }: { block: ScheduleBlock }) {
  return (
    <article className="schedule-card schedule-card--stacked">
      <div className="schedule-card__body">
        <div>
          <span className="schedule-card__time">
            {block.startTime} – {block.endTime}
          </span>
          <h3>{block.programName ?? 'Bloque sin programa'}</h3>
          <p>{block.items.length} elementos programados</p>
        </div>
        <StatusBadge tone="success">Publicado</StatusBadge>
      </div>
      <details className="schedule-details">
        <summary>Ver elementos del bloque</summary>
        {block.items.length > 0 ? (
          <ScheduleItemList items={block.items} />
        ) : (
          <p className="schedule-details__empty">Este bloque todavía no tiene elementos.</p>
        )}
      </details>
    </article>
  )
}

export function ParrillaPage() {
  const { data, loading, error, reload } = usePublishedSchedule()
  const [activeDay, setActiveDay] = useState(() => getIsoDayOfWeek())
  const weekDates = getWeekDates()
  const blocks = useMemo(() => data?.blocks ?? [], [data])

  const dayBlocks = useMemo(
    () => blocks.filter((block) => block.dayOfWeek === activeDay),
    [blocks, activeDay]
  )

  const stats = useMemo(() => {
    const conflicts = WEEK_DAYS.reduce((total, _, index) => {
      const day = blocks.filter((block) => block.dayOfWeek === index + 1)
      return total + countOverlaps(day)
    }, 0)
    return { total: blocks.length, published: blocks.length, conflicts }
  }, [blocks])

  return (
    <section className="page">
      <PageHeader
        eyebrow="Programación"
        title="Parrilla"
        description="Organiza los bloques, horarios y programas de la emisora."
        actions={
          <>
            <button className="btn btn--ghost" type="button" onClick={reload} disabled={loading}>
              <RefreshCw size={16} />
              Actualizar
            </button>
            <button className="btn btn--primary" type="button" disabled>
              <CalendarPlus size={16} />
              Nueva parrilla
            </button>
          </>
        }
      />

      <div className="stats-grid stats-grid--three">
        <StatCard
          label="Bloques"
          value={String(stats.total)}
          hint="En la semana publicada"
          icon={LayoutGrid}
        />
        <StatCard
          label="Publicados"
          value={String(stats.published)}
          hint={data?.version?.name ?? 'Sin parrilla publicada'}
          icon={CheckCircle2}
        />
        <StatCard
          label="Conflictos"
          value={String(stats.conflicts)}
          hint="Solapamientos detectados"
          icon={ShieldAlert}
        />
      </div>

      <Panel
        title="Vista semanal"
        subtitle={
          data?.version
            ? `${data.version.name}${data.draftCount > 0 ? ` · ${data.draftCount} borrador` : ''}`
            : 'Sin versión publicada'
        }
      >
        <div className="week-strip" aria-label="Días de la semana">
          {WEEK_DAYS.map((day, index) => (
            <button
              key={day}
              type="button"
              className={`week-strip__day ${activeDay === index + 1 ? 'week-strip__day--active' : ''}`}
              onClick={() => setActiveDay(index + 1)}
              aria-pressed={activeDay === index + 1}
            >
              <span>{day}</span>
              <strong>{weekDates[index]}</strong>
            </button>
          ))}
        </div>

        {error ? (
          <div className="inline-alert" role="alert">
            <AlertTriangle size={16} />
            <span>{error}</span>
            <button className="btn btn--ghost" type="button" onClick={reload}>
              Reintentar
            </button>
          </div>
        ) : null}

        {loading && blocks.length === 0 ? (
          <p className="loading-line">Cargando parrilla...</p>
        ) : dayBlocks.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={`No hay bloques el ${WEEK_DAYS[activeDay - 1] ?? ''}`}
            description="Selecciona otro día o publica una parrilla con bloques para esta jornada."
          />
        ) : (
          <div className="schedule-list">
            {dayBlocks.map((block) => (
              <ScheduleCard key={block.id} block={block} />
            ))}
          </div>
        )}
      </Panel>
    </section>
  )
}
