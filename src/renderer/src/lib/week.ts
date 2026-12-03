export const WEEK_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const

export type WeekDay = (typeof WEEK_DAYS)[number]

export const WEEK_DAY_LABELS = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo'
] as const

export interface TimeRange {
  startTime: string
  endTime: string
}

/** Fechas (día del mes) de la semana actual, de lunes a domingo. */
export function getWeekDates(reference = new Date()): number[] {
  const monday = new Date(reference)
  const offset = monday.getDay() === 0 ? -6 : 1 - monday.getDay()
  monday.setDate(monday.getDate() + offset)
  monday.setHours(0, 0, 0, 0)

  return WEEK_DAYS.map((_, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    return date.getDate()
  })
}

/** Día ISO: 1 = lunes ... 7 = domingo. */
export function getIsoDayOfWeek(reference = new Date()): number {
  return reference.getDay() === 0 ? 7 : reference.getDay()
}

export function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return 0
  }
  return hours * 60 + minutes
}

/** Cantidad de pares de bloques que se solapan en un mismo día. */
export function countOverlaps(blocks: readonly TimeRange[]): number {
  const sorted = [...blocks].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
  let overlaps = 0

  for (let i = 0; i < sorted.length; i += 1) {
    const current = sorted[i]
    if (!current) {
      continue
    }
    for (let j = i + 1; j < sorted.length; j += 1) {
      const next = sorted[j]
      if (!next) {
        continue
      }
      if (timeToMinutes(next.startTime) < timeToMinutes(current.endTime)) {
        overlaps += 1
      }
    }
  }

  return overlaps
}
