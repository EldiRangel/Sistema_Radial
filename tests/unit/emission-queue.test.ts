import { describe, expect, it } from 'vitest'
import type { MediaItem, ScheduleBlock } from '../../src/shared/types/domain'
import { buildEmissionQueue } from '../../src/renderer/src/lib/emission-queue'

function mediaItem(
  id: number,
  title: string,
  status: MediaItem['status'] = 'disponible'
): MediaItem {
  return {
    id,
    title,
    artist: null,
    genre: null,
    type: 'cancion',
    durationMs: 60_000,
    cueInMs: 0,
    cueOutMs: 0,
    fadeInMs: 0,
    fadeOutMs: 0,
    storageKey: `musica/${title.toLowerCase().replace(/\s+/g, '-')}.wav`,
    status,
    fileHash: null
  }
}

function scheduleBlock(items: ScheduleBlock['items']): ScheduleBlock {
  return {
    id: 7,
    dayOfWeek: 5,
    startTime: '06:00',
    endTime: '08:00',
    programId: 1,
    programName: 'Amanecer RadioFlow',
    items
  }
}

describe('cola de emisión de la cabina', () => {
  it('agrega al final los audios disponibles de la biblioteca que no están programados', () => {
    const scheduledA = mediaItem(1, 'Programada A')
    const scheduledB = mediaItem(2, 'Programada B')
    const imported = mediaItem(3, 'Recién importada')
    const missing = mediaItem(4, 'Sin archivo', 'faltante')
    const anotherScheduled = mediaItem(5, 'Programada en otro bloque')

    const queue = buildEmissionQueue(
      [
        scheduleBlock([
          {
            id: 10,
            mediaId: scheduledA.id,
            position: 1,
            scheduledTime: null,
            title: scheduledA.title,
            artist: scheduledA.artist,
            durationMs: scheduledA.durationMs,
            type: scheduledA.type,
            storageKey: scheduledA.storageKey,
            status: scheduledA.status
          },
          {
            id: 11,
            mediaId: missing.id,
            position: 2,
            scheduledTime: null,
            title: missing.title,
            artist: missing.artist,
            durationMs: missing.durationMs,
            type: missing.type,
            storageKey: missing.storageKey,
            status: missing.status
          },
          {
            id: 12,
            mediaId: scheduledB.id,
            position: 3,
            scheduledTime: null,
            title: scheduledB.title,
            artist: scheduledB.artist,
            durationMs: scheduledB.durationMs,
            type: scheduledB.type,
            storageKey: scheduledB.storageKey,
            status: scheduledB.status
          }
        ])
      ],
      [scheduledA, scheduledB, imported, missing, anotherScheduled]
    )

    expect(queue.scheduledCount).toBe(2)
    expect(queue.libraryCount).toBe(2)
    expect(queue.entries.map((entry) => entry.item.title)).toEqual([
      'Programada A',
      'Programada B',
      'Recién importada',
      'Programada en otro bloque'
    ])
    expect(queue.entries[0]?.trackId).toBe('item-10')
    expect(queue.entries[0]?.blockStart).toBe('06:00')
    expect(queue.entries[2]?.trackId).toBe(`media-${imported.id}`)
    expect(queue.entries[2]?.origin).toBe('biblioteca')
    expect(queue.entries[2]?.blockId).toBeNull()
    expect(queue.entries[2]?.programName).toBe('Biblioteca')
    expect(queue.entries.every((entry) => entry.item.status === 'disponible')).toBe(true)
  })

  it('no duplica un audio que ya aparece en la parrilla del día', () => {
    const scheduled = mediaItem(1, 'Única')
    const queue = buildEmissionQueue(
      [
        scheduleBlock([
          {
            id: 10,
            mediaId: scheduled.id,
            position: 1,
            scheduledTime: null,
            title: scheduled.title,
            artist: scheduled.artist,
            durationMs: scheduled.durationMs,
            type: scheduled.type,
            storageKey: scheduled.storageKey,
            status: scheduled.status
          }
        ])
      ],
      [scheduled]
    )

    expect(queue.entries).toHaveLength(1)
    expect(queue.libraryCount).toBe(0)
  })
})
