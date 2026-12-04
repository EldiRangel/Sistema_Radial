import { describe, expect, it } from 'vitest'
import {
  parseCampaignInput,
  parseId,
  parseMediaInput,
  parseMoveDirection,
  parseScheduleBlockInput,
  parseScheduleItemInput,
  parseScheduleVersionInput,
  parseSettingsInput
} from '../../src/main/validation'

const validCampaign = {
  advertiserName: 'Anunciante de prueba',
  name: 'Campaña de prueba',
  startDate: Date.now(),
  endDate: Date.now() + 86_400_000,
  priority: 5,
  active: true,
  mediaIds: [1, 2, 2],
  rule: {
    daysOfWeek: '1,2,3,4,5',
    startTime: '06:00',
    endTime: '22:00',
    maxPerHour: 2,
    maxPerDay: 12,
    minSeparationMinutes: 30
  }
}

describe('validación de entrada IPC', () => {
  it('normaliza los datos de un audio y aplica valores por defecto', () => {
    expect(
      parseMediaInput({
        title: '  Canción  ',
        artist: ' Artista ',
        genre: '',
        type: 'cancion'
      })
    ).toEqual({
      title: 'Canción',
      artist: 'Artista',
      genre: null,
      type: 'cancion',
      cueInMs: 0,
      cueOutMs: 0,
      fadeInMs: 0,
      fadeOutMs: 0
    })
  })

  it('rechaza tipos de audio desconocidos y títulos vacíos', () => {
    expect(() => parseMediaInput({ title: 'X', type: 'podcast' })).toThrow()
    expect(() => parseMediaInput({ title: '   ', type: 'cancion' })).toThrow()
  })

  it('valida horarios, días y fechas del bloque y la campaña', () => {
    expect(() =>
      parseScheduleBlockInput({
        versionId: 1,
        programId: null,
        dayOfWeek: 1,
        startTime: '10:00',
        endTime: '09:00'
      })
    ).toThrow()

    expect(() =>
      parseCampaignInput({ ...validCampaign, rule: { ...validCampaign.rule, daysOfWeek: '0,8' } })
    ).toThrow()
    expect(() => parseCampaignInput({ ...validCampaign, advertiserName: '' })).toThrow()
  })

  it('deduplica los audios de una campaña y valida la franja', () => {
    const parsed = parseCampaignInput(validCampaign)
    expect(parsed.mediaIds).toEqual([1, 2])
    expect(parsed.rule.maxPerHour).toBe(2)

    expect(() =>
      parseCampaignInput({
        ...validCampaign,
        rule: { ...validCampaign.rule, startTime: '23:00', endTime: '01:00' }
      })
    ).toThrow()
  })

  it('valida parrillas, elementos, configuración e identificadores', () => {
    expect(parseScheduleVersionInput({ name: ' Nueva parrilla ', copyFromVersionId: '3' })).toEqual(
      {
        name: 'Nueva parrilla',
        copyFromVersionId: 3
      }
    )
    expect(parseScheduleItemInput({ blockId: 1, mediaId: 2 })).toEqual({ blockId: 1, mediaId: 2 })
    expect(parseSettingsInput({ stationName: 'Radio', timezone: 'UTC' })).toEqual({
      stationName: 'Radio',
      timezone: 'UTC',
      crossfadeMs: 3000,
      volume: 0.8
    })
    expect(() =>
      parseSettingsInput({ stationName: 'Radio', timezone: 'UTC', volume: 1.5 })
    ).toThrow()
    expect(parseMoveDirection('up')).toBe('up')
    expect(() => parseMoveDirection('left')).toThrow()
    expect(parseId('12', 'El audio')).toBe(12)
    expect(() => parseId('abc', 'El audio')).toThrow()
  })
})
