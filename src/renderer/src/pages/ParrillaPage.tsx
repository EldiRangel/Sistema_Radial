import { CalendarDays, CalendarPlus, CheckCircle2, LayoutGrid, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { getScheduleStats, SCHEDULE_MOCK, WEEK_DAYS } from '../mocks/schedule'

const STATUS_TONE = {
  publicado: 'success',
  borrador: 'warning',
  conflicto: 'danger'
} as const

const STATUS_LABEL = {
  publicado: 'Publicado',
  borrador: 'Borrador',
  conflicto: 'Conflicto'
} as const

export function ParrillaPage() {
  const [activeDay, setActiveDay] = useState<(typeof WEEK_DAYS)[number]>('Lun')

  const stats = getScheduleStats(SCHEDULE_MOCK)
  const dayBlocks = useMemo(
    () => SCHEDULE_MOCK.filter((block) => block.day === activeDay),
    [activeDay]
  )

  return (
    <section className="page">
      <PageHeader
        eyebrow="Programación"
        title="Parrilla"
        description="Organiza los bloques, horarios y programas de la emisora."
        actions={
          <button className="btn btn--primary" type="button" disabled>
            <CalendarPlus size={16} />
            Nueva parrilla
          </button>
        }
      />

      <div className="stats-grid stats-grid--three">
        <StatCard
          label="Bloques"
          value={String(stats.total)}
          hint="En la semana actual"
          icon={LayoutGrid}
        />
        <StatCard
          label="Publicados"
          value={String(stats.published)}
          hint="Listos para emitir"
          icon={CheckCircle2}
        />
        <StatCard
          label="Conflictos"
          value={String(stats.conflicts)}
          hint="Solapamientos o huecos"
          icon={ShieldAlert}
        />
      </div>

      <Panel title="Vista semanal" subtitle="Lunes a domingo (mock)">
        <div className="week-strip" aria-label="Días de la semana">
          {WEEK_DAYS.map((day, index) => (
            <button
              key={day}
              type="button"
              className={`week-strip__day ${activeDay === day ? 'week-strip__day--active' : ''}`}
              onClick={() => setActiveDay(day)}
              aria-pressed={activeDay === day}
            >
              <span>{day}</span>
              <strong>{17 + index}</strong>
            </button>
          ))}
        </div>

        {dayBlocks.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={`No hay bloques el ${activeDay}`}
            description="Selecciona otro día o crea un bloque cuando la función esté conectada."
          />
        ) : (
          <div className="schedule-list">
            {dayBlocks.map((block) => (
              <article key={block.id} className="schedule-card">
                <div>
                  <span className="schedule-card__time">
                    {block.start} – {block.end}
                  </span>
                  <h3>{block.title}</h3>
                  <p>{block.items} elementos programados</p>
                </div>
                <StatusBadge tone={STATUS_TONE[block.status]}>
                  {STATUS_LABEL[block.status]}
                </StatusBadge>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </section>
  )
}
