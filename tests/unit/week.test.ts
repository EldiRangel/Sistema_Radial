import { describe, expect, it } from 'vitest'
import {
  countOverlaps,
  getIsoDayOfWeek,
  getWeekDates,
  timeToMinutes,
  WEEK_DAYS
} from '../../src/renderer/src/lib/week'

describe('utilidades de semana', () => {
  it('calcula la semana actual de lunes a domingo', () => {
    const dates = getWeekDates(new Date('2026-12-02T12:00:00'))

    expect(dates).toEqual([30, 1, 2, 3, 4, 5, 6])
    expect(dates).toHaveLength(WEEK_DAYS.length)
  })

  it('convierte el día de JavaScript a día ISO', () => {
    expect(getIsoDayOfWeek(new Date('2026-12-03T12:00:00'))).toBe(4)
    expect(getIsoDayOfWeek(new Date('2026-12-06T12:00:00'))).toBe(7)
    expect(getIsoDayOfWeek(new Date('2026-12-07T12:00:00'))).toBe(1)
  })

  it('detecta solapamientos entre bloques del mismo día', () => {
    const overlaps = countOverlaps([
      { startTime: '06:00', endTime: '08:00' },
      { startTime: '07:30', endTime: '09:00' },
      { startTime: '10:00', endTime: '11:00' }
    ])

    expect(overlaps).toBe(1)
    expect(countOverlaps([])).toBe(0)
    expect(
      countOverlaps([
        { startTime: '06:00', endTime: '08:00' },
        { startTime: '08:00', endTime: '10:00' }
      ])
    ).toBe(0)
  })

  it('convierte horas HH:MM a minutos', () => {
    expect(timeToMinutes('06:30')).toBe(390)
    expect(timeToMinutes('00:00')).toBe(0)
    expect(timeToMinutes('valor-invalido')).toBe(0)
  })
})
