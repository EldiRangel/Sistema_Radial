import type { MediaItem, ScheduleBlock, ScheduleItem } from '@shared/types/domain'

export type QueueOrigin = 'parrilla' | 'biblioteca'

export interface QueueEntry {
  trackId: string
  blockId: number | null
  blockStart: string | null
  blockEnd: string | null
  programName: string
  origin: QueueOrigin
  item: ScheduleItem
}

export interface EmissionQueue {
  entries: QueueEntry[]
  scheduledCount: number
  libraryCount: number
}

function mediaToScheduleItem(media: MediaItem): ScheduleItem {
  return {
    id: 0,
    mediaId: media.id,
    position: 0,
    scheduledTime: null,
    title: media.title,
    artist: media.artist,
    durationMs: media.durationMs,
    type: media.type,
    storageKey: media.storageKey,
    status: media.status
  }
}

/**
 * Construye la cola de la cabina con la parrilla disponible del día y, al final,
 * los audios disponibles de la biblioteca que no forman parte de la parrilla de hoy.
 * Así un audio recién importado se puede emitir sin esperar a una nueva parrilla.
 */
export function buildEmissionQueue(
  blocks: readonly ScheduleBlock[],
  library: readonly MediaItem[]
): EmissionQueue {
  const scheduled = blocks.flatMap((block) =>
    block.items
      .filter((item) => item.status === 'disponible')
      .map((item) => ({
        trackId: `item-${item.id}`,
        blockId: block.id,
        blockStart: block.startTime,
        blockEnd: block.endTime,
        programName: block.programName ?? 'Sin programa',
        origin: 'parrilla' as const,
        item
      }))
  )

  const scheduledMediaIds = new Set(scheduled.map((entry) => entry.item.mediaId))
  const extras = library
    .filter((media) => media.status === 'disponible' && !scheduledMediaIds.has(media.id))
    .map((media) => ({
      trackId: `media-${media.id}`,
      blockId: null,
      blockStart: null,
      blockEnd: null,
      programName: 'Biblioteca',
      origin: 'biblioteca' as const,
      item: mediaToScheduleItem(media)
    }))

  return {
    entries: [...scheduled, ...extras],
    scheduledCount: scheduled.length,
    libraryCount: extras.length
  }
}
