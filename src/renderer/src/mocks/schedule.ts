export const WEEK_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const

export type WeekDay = (typeof WEEK_DAYS)[number]

export interface MockScheduleBlock {
  id: string
  day: WeekDay
  start: string
  end: string
  title: string
  items: number
  status: 'publicado' | 'borrador' | 'conflicto'
}

export const SCHEDULE_MOCK: MockScheduleBlock[] = [
  {
    id: 'blk-001',
    day: 'Lun',
    start: '06:00',
    end: '08:00',
    title: 'Amanecer RadioFlow',
    items: 12,
    status: 'publicado'
  },
  {
    id: 'blk-002',
    day: 'Lun',
    start: '08:00',
    end: '10:00',
    title: 'Café con Noticias',
    items: 9,
    status: 'publicado'
  },
  {
    id: 'blk-003',
    day: 'Mar',
    start: '14:00',
    end: '16:00',
    title: 'Tarde Musical',
    items: 18,
    status: 'borrador'
  },
  {
    id: 'blk-004',
    day: 'Mié',
    start: '18:00',
    end: '19:00',
    title: 'Especial Deportivo',
    items: 7,
    status: 'conflicto'
  }
]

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

export function getScheduleStats(blocks: MockScheduleBlock[]) {
  let published = 0
  let conflicts = 0

  for (const block of blocks) {
    if (block.status === 'publicado') published += 1
    if (block.status === 'conflicto') conflicts += 1
  }

  return { total: blocks.length, published, conflicts }
}
