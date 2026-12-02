export interface MockScheduleBlock {
  id: string
  day: string
  start: string
  end: string
  title: string
  items: number
  status: 'publicado' | 'borrador' | 'conflicto'
}

export const WEEK_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const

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

export function getScheduleStats(blocks: MockScheduleBlock[]) {
  return {
    total: blocks.length,
    published: blocks.filter((b) => b.status === 'publicado').length,
    conflicts: blocks.filter((b) => b.status === 'conflicto').length
  }
}
