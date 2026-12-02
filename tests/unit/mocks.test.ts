import { describe, expect, it } from 'vitest'
import { getLibraryStats, LIBRARY_MOCK } from '../../src/renderer/src/mocks/library'
import {
  getScheduleStats,
  getWeekDates,
  SCHEDULE_MOCK,
  WEEK_DAYS
} from '../../src/renderer/src/mocks/schedule'

describe('mocks de biblioteca', () => {
  it('calcula totales, faltantes y duración real', () => {
    const stats = getLibraryStats(LIBRARY_MOCK)

    expect(stats.total).toBe(5)
    expect(stats.missing).toBe(1)
    expect(stats.duration).toBe('04:52')
  })
})

describe('mocks de parrilla', () => {
  it('calcula bloques publicados y conflictos', () => {
    const stats = getScheduleStats(SCHEDULE_MOCK)

    expect(stats).toEqual({ total: 4, published: 2, conflicts: 1 })
  })

  it('calcula la semana actual de lunes a domingo', () => {
    const dates = getWeekDates(new Date('2026-12-02T12:00:00'))

    expect(dates).toEqual([30, 1, 2, 3, 4, 5, 6])
    expect(dates).toHaveLength(WEEK_DAYS.length)
  })
})
