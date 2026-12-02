import { CalendarDays, CalendarPlus, CheckCircle2, LayoutGrid, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { getScheduleStats, getWeekDates, SCHEDULE_MOCK, WEEK_DAYS } from '../mocks/schedule'
import type { MockScheduleBlock, WeekDay } from '../mocks/schedule'

const STATUS_META: Record<
  MockScheduleBlock['status'],
  { label: string; tone: 'success' | 'warning' | 'danger' }
> = {
  publicado: { label: 'Publicado', tone: 'success' },
  borrador: { label: 'Borrador', tone: 'warning' },
  conflicto: { label: 'Conflicto', tone: 'danger' }
}

const SCHEDULE_STATS = getScheduleStats(SCHEDULE_MOCK)

export function ParrillaPage() {
  const [activeDay, setActiveDay] = useState<WeekDay>('Lun')
  const dayBlocks = SCHEDULE_MOCK.filter((block) => block.day === activeDay)
  const weekDates = getWeekDates()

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
          value={String(SCHEDULE_STATS.total)}
          hint="En la semana actual"
          icon={LayoutGrid}
        />
        <StatCard
          label="Publicados"
          value={String(SCHEDULE_STATS.published)}
          hint="Listos para emitir"
          icon={CheckCircle2}
        />
        <StatCard
          label="Conflictos"
          value={String(SCHEDULE_STATS.conflicts)}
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
              <strong>{weekDates[index]}</strong>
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
                <StatusBadge tone={STATUS_META[block.status].tone}>
                  {STATUS_META[block.status].label}
                </StatusBadge>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </section>
  )
}
