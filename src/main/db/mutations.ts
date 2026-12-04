import { and, asc, eq, ne } from 'drizzle-orm'
import type {
  CampaignInput,
  MediaInput,
  MediaItem,
  MediaType,
  MoveDirection,
  ScheduleBlockInput,
  ScheduleItemInput,
  ScheduleVersionInput,
  SettingsInput
} from '../../shared/types/domain'
import type { Db } from './client'
import { getAppSettings, getMediaById } from './queries'
import {
  adRules,
  advertisers,
  auditLog,
  blockItems,
  blocks,
  campaignMedia,
  campaigns,
  incidents,
  media,
  playLog,
  programs,
  scheduleVersions,
  settings,
  stations,
  users
} from './schema'

function getStationId(db: Db): number {
  const station = db.select({ id: stations.id }).from(stations).get()
  if (!station) {
    throw new Error('No hay una emisora configurada.')
  }
  return station.id
}

function writeAudit(
  db: Db,
  stationId: number,
  action: string,
  entity: string,
  entityId: number | null,
  details: string
): void {
  const user = db.select({ id: users.id }).from(users).get()
  db.insert(auditLog)
    .values({
      stationId,
      userId: user?.id ?? null,
      action,
      entity,
      entityId,
      details
    })
    .run()
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  return (hours ?? 0) * 60 + (minutes ?? 0)
}

function assertNoOverlap(
  db: Db,
  versionId: number,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
  excludeId?: number
): void {
  const rows = db
    .select({
      id: blocks.id,
      startTime: blocks.startTime,
      endTime: blocks.endTime
    })
    .from(blocks)
    .where(and(eq(blocks.scheduleVersionId, versionId), eq(blocks.dayOfWeek, dayOfWeek)))
    .all()

  const start = timeToMinutes(startTime)
  const end = timeToMinutes(endTime)
  for (const row of rows) {
    if (row.id === excludeId) {
      continue
    }
    const rowStart = timeToMinutes(row.startTime)
    const rowEnd = timeToMinutes(row.endTime)
    if (start < rowEnd && rowStart < end) {
      throw new Error(`El bloque se solapa con ${row.startTime}–${row.endTime}.`)
    }
  }
}

function getDraftVersion(db: Db, versionId: number) {
  const version = db.select().from(scheduleVersions).where(eq(scheduleVersions.id, versionId)).get()
  if (!version) {
    throw new Error('La parrilla no existe.')
  }
  if (version.status !== 'borrador') {
    throw new Error('Solo se puede editar una parrilla en borrador.')
  }
  return version
}

// ---------- Biblioteca ----------

export interface NewMediaRecord {
  stationId: number
  title: string
  artist: string | null
  genre: string | null
  type: MediaType
  durationMs: number
  storageKey: string
  fileHash: string
}

export function createMediaRecord(db: Db, input: NewMediaRecord): MediaItem {
  const row = db
    .insert(media)
    .values({
      stationId: input.stationId,
      title: input.title,
      artist: input.artist,
      genre: input.genre,
      type: input.type,
      durationMs: input.durationMs,
      storageKey: input.storageKey,
      fileHash: input.fileHash,
      status: 'disponible'
    })
    .returning()
    .get()

  writeAudit(db, input.stationId, 'importar_audio', 'media', row.id, input.storageKey)
  const item = getMediaById(db, row.id)
  if (!item) {
    throw new Error('No se pudo leer el audio importado.')
  }
  return item
}

export function updateMedia(db: Db, id: number, input: MediaInput): MediaItem {
  const row = db.select().from(media).where(eq(media.id, id)).get()
  if (!row) {
    throw new Error('El audio no existe.')
  }
  if (input.cueInMs >= row.durationMs) {
    throw new Error('El punto de entrada debe estar dentro del audio.')
  }
  if (input.cueOutMs > 0 && input.cueOutMs <= input.cueInMs) {
    throw new Error('El punto de salida debe ser posterior al de entrada.')
  }
  if (input.cueOutMs > row.durationMs) {
    throw new Error('El punto de salida no puede superar la duración del audio.')
  }

  db.update(media)
    .set({
      title: input.title,
      artist: input.artist,
      genre: input.genre,
      type: input.type,
      cueInMs: input.cueInMs,
      cueOutMs: input.cueOutMs,
      fadeInMs: input.fadeInMs,
      fadeOutMs: input.fadeOutMs
    })
    .where(eq(media.id, id))
    .run()

  writeAudit(db, row.stationId, 'editar_audio', 'media', id, input.title)
  const item = getMediaById(db, id)
  if (!item) {
    throw new Error('No se pudo leer el audio actualizado.')
  }
  return item
}

export function deleteMedia(db: Db, id: number): { storageKey: string } {
  const row = db.select().from(media).where(eq(media.id, id)).get()
  if (!row) {
    throw new Error('El audio no existe.')
  }

  const playCount = db.select({ id: playLog.id }).from(playLog).where(eq(playLog.mediaId, id)).all()
  if (playCount.length > 0) {
    throw new Error('No se puede eliminar: el audio tiene emisiones registradas.')
  }

  db.transaction((tx) => {
    tx.delete(campaignMedia).where(eq(campaignMedia.mediaId, id)).run()
    tx.delete(blockItems).where(eq(blockItems.mediaId, id)).run()
    tx.delete(media).where(eq(media.id, id)).run()
  })
  writeAudit(db, row.stationId, 'eliminar_audio', 'media', id, row.storageKey)
  return { storageKey: row.storageKey }
}

// ---------- Parrilla ----------

export function createScheduleVersion(db: Db, input: ScheduleVersionInput): number {
  const stationId = getStationId(db)
  const versionId = db.transaction((tx) => {
    const version = tx
      .insert(scheduleVersions)
      .values({ stationId, name: input.name, status: 'borrador' })
      .returning()
      .get()

    if (input.copyFromVersionId) {
      const source = tx
        .select()
        .from(scheduleVersions)
        .where(eq(scheduleVersions.id, input.copyFromVersionId))
        .get()
      if (!source) {
        throw new Error('La parrilla de origen no existe.')
      }
      const sourceBlocks = tx
        .select()
        .from(blocks)
        .where(eq(blocks.scheduleVersionId, source.id))
        .all()
      for (const sourceBlock of sourceBlocks) {
        const block = tx
          .insert(blocks)
          .values({
            scheduleVersionId: version.id,
            programId: sourceBlock.programId,
            dayOfWeek: sourceBlock.dayOfWeek,
            startTime: sourceBlock.startTime,
            endTime: sourceBlock.endTime
          })
          .returning()
          .get()
        const sourceItems = tx
          .select()
          .from(blockItems)
          .where(eq(blockItems.blockId, sourceBlock.id))
          .all()
        for (const item of sourceItems) {
          tx.insert(blockItems)
            .values({
              blockId: block.id,
              mediaId: item.mediaId,
              position: item.position,
              scheduledTime: item.scheduledTime
            })
            .run()
        }
      }
    }

    return version.id
  })

  writeAudit(
    db,
    stationId,
    'crear_parrilla',
    'schedule_versions',
    versionId,
    input.copyFromVersionId ? `Copia de la versión ${input.copyFromVersionId}` : input.name
  )
  return versionId
}

export function updateScheduleVersion(db: Db, id: number, name: string): void {
  const version = getDraftVersion(db, id)
  db.update(scheduleVersions).set({ name }).where(eq(scheduleVersions.id, id)).run()
  writeAudit(db, version.stationId, 'renombrar_parrilla', 'schedule_versions', id, name)
}

export function deleteScheduleVersion(db: Db, id: number): void {
  const version = getDraftVersion(db, id)
  db.transaction((tx) => {
    const versionBlocks = tx
      .select({ id: blocks.id })
      .from(blocks)
      .where(eq(blocks.scheduleVersionId, id))
      .all()
    for (const block of versionBlocks) {
      tx.delete(blockItems).where(eq(blockItems.blockId, block.id)).run()
    }
    tx.delete(blocks).where(eq(blocks.scheduleVersionId, id)).run()
    tx.delete(scheduleVersions).where(eq(scheduleVersions.id, id)).run()
  })
  writeAudit(db, version.stationId, 'eliminar_parrilla', 'schedule_versions', id, version.name)
}

export function publishScheduleVersion(db: Db, id: number): void {
  const version = db.select().from(scheduleVersions).where(eq(scheduleVersions.id, id)).get()
  if (!version) {
    throw new Error('La parrilla no existe.')
  }
  if (version.status === 'publicada') {
    return
  }
  const versionBlocks = db.select().from(blocks).where(eq(blocks.scheduleVersionId, id)).all()
  if (versionBlocks.length === 0) {
    throw new Error('Agrega al menos un bloque antes de publicar.')
  }
  for (let i = 0; i < versionBlocks.length; i += 1) {
    const current = versionBlocks[i]
    if (!current) {
      continue
    }
    for (let j = i + 1; j < versionBlocks.length; j += 1) {
      const next = versionBlocks[j]
      if (!next || current.dayOfWeek !== next.dayOfWeek) {
        continue
      }
      if (
        timeToMinutes(current.startTime) < timeToMinutes(next.endTime) &&
        timeToMinutes(next.startTime) < timeToMinutes(current.endTime)
      ) {
        throw new Error(
          `Hay bloques solapados el día ${current.dayOfWeek}: ${current.startTime} y ${next.startTime}.`
        )
      }
    }
  }

  db.update(scheduleVersions)
    .set({ status: 'publicada', publishedAt: Date.now() })
    .where(eq(scheduleVersions.id, id))
    .run()
  writeAudit(db, version.stationId, 'publicar_parrilla', 'schedule_versions', id, version.name)
}

export function saveScheduleBlock(db: Db, input: ScheduleBlockInput): number {
  const version = getDraftVersion(db, input.versionId)
  assertNoOverlap(db, input.versionId, input.dayOfWeek, input.startTime, input.endTime, input.id)

  if (input.programId) {
    const program = db
      .select({ id: programs.id })
      .from(programs)
      .where(eq(programs.id, input.programId))
      .get()
    if (!program) {
      throw new Error('El programa no existe.')
    }
  }

  if (input.id) {
    const existing = db.select().from(blocks).where(eq(blocks.id, input.id)).get()
    if (!existing || existing.scheduleVersionId !== input.versionId) {
      throw new Error('El bloque no pertenece a esta parrilla.')
    }
    db.update(blocks)
      .set({
        programId: input.programId,
        dayOfWeek: input.dayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime
      })
      .where(eq(blocks.id, input.id))
      .run()
    writeAudit(db, version.stationId, 'editar_bloque', 'blocks', input.id, input.startTime)
    return input.id
  }

  const block = db
    .insert(blocks)
    .values({
      scheduleVersionId: input.versionId,
      programId: input.programId,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime
    })
    .returning()
    .get()
  writeAudit(db, version.stationId, 'crear_bloque', 'blocks', block.id, input.startTime)
  return block.id
}

export function deleteScheduleBlock(db: Db, id: number): void {
  const block = db.select().from(blocks).where(eq(blocks.id, id)).get()
  if (!block) {
    throw new Error('El bloque no existe.')
  }
  const version = getDraftVersion(db, block.scheduleVersionId)
  db.transaction((tx) => {
    tx.delete(blockItems).where(eq(blockItems.blockId, id)).run()
    tx.delete(blocks).where(eq(blocks.id, id)).run()
  })
  writeAudit(db, version.stationId, 'eliminar_bloque', 'blocks', id, block.startTime)
}

export function addScheduleItem(db: Db, input: ScheduleItemInput): number {
  const block = db.select().from(blocks).where(eq(blocks.id, input.blockId)).get()
  if (!block) {
    throw new Error('El bloque no existe.')
  }
  const version = getDraftVersion(db, block.scheduleVersionId)
  const mediaRow = db.select({ id: media.id }).from(media).where(eq(media.id, input.mediaId)).get()
  if (!mediaRow) {
    throw new Error('El audio no existe.')
  }
  const last = db
    .select({ position: blockItems.position })
    .from(blockItems)
    .where(eq(blockItems.blockId, input.blockId))
    .orderBy(asc(blockItems.position))
    .all()
    .at(-1)
  const item = db
    .insert(blockItems)
    .values({
      blockId: input.blockId,
      mediaId: input.mediaId,
      position: (last?.position ?? 0) + 1
    })
    .returning()
    .get()
  writeAudit(
    db,
    version.stationId,
    'agregar_elemento',
    'block_items',
    item.id,
    String(input.mediaId)
  )
  return item.id
}

export function removeScheduleItem(db: Db, id: number): void {
  const item = db.select().from(blockItems).where(eq(blockItems.id, id)).get()
  if (!item) {
    throw new Error('El elemento no existe.')
  }
  const block = db.select().from(blocks).where(eq(blocks.id, item.blockId)).get()
  if (!block) {
    throw new Error('El bloque no existe.')
  }
  const version = getDraftVersion(db, block.scheduleVersionId)
  db.transaction((tx) => {
    tx.delete(blockItems).where(eq(blockItems.id, id)).run()
    const remaining = tx
      .select()
      .from(blockItems)
      .where(eq(blockItems.blockId, item.blockId))
      .orderBy(asc(blockItems.position))
      .all()
    remaining.forEach((row, index) => {
      if (row.position !== index + 1) {
        tx.update(blockItems)
          .set({ position: index + 1 })
          .where(eq(blockItems.id, row.id))
          .run()
      }
    })
  })
  writeAudit(db, version.stationId, 'quitar_elemento', 'block_items', id, String(item.mediaId))
}

export function moveScheduleItem(db: Db, id: number, direction: MoveDirection): void {
  const item = db.select().from(blockItems).where(eq(blockItems.id, id)).get()
  if (!item) {
    throw new Error('El elemento no existe.')
  }
  const block = db.select().from(blocks).where(eq(blocks.id, item.blockId)).get()
  if (!block) {
    throw new Error('El bloque no existe.')
  }
  getDraftVersion(db, block.scheduleVersionId)
  const siblings = db
    .select()
    .from(blockItems)
    .where(eq(blockItems.blockId, item.blockId))
    .orderBy(asc(blockItems.position))
    .all()
  const index = siblings.findIndex((row) => row.id === id)
  const targetIndex = direction === 'up' ? index - 1 : index + 1
  const target = siblings[targetIndex]
  if (!target) {
    return
  }
  db.transaction((tx) => {
    tx.update(blockItems).set({ position: -1 }).where(eq(blockItems.id, item.id)).run()
    tx.update(blockItems).set({ position: item.position }).where(eq(blockItems.id, target.id)).run()
    tx.update(blockItems).set({ position: target.position }).where(eq(blockItems.id, item.id)).run()
  })
}

// ---------- Campañas ----------

export function saveCampaign(db: Db, input: CampaignInput): number {
  const stationId = getStationId(db)
  const campaignId = db.transaction((tx) => {
    let advertiserId = input.advertiserId ?? 0
    if (advertiserId) {
      const advertiser = tx.select().from(advertisers).where(eq(advertisers.id, advertiserId)).get()
      if (!advertiser) {
        throw new Error('El anunciante no existe.')
      }
    } else {
      const name = input.advertiserName
      if (!name) {
        throw new Error('Escribe el nombre del anunciante.')
      }
      const existing = tx
        .select()
        .from(advertisers)
        .where(and(eq(advertisers.stationId, stationId), eq(advertisers.name, name)))
        .get()
      if (existing) {
        advertiserId = existing.id
      } else {
        const created = tx
          .insert(advertisers)
          .values({ stationId, name, contact: input.advertiserContact ?? null })
          .returning()
          .get()
        advertiserId = created.id
      }
    }

    const duplicate = tx
      .select({ id: campaigns.id })
      .from(campaigns)
      .where(
        and(
          eq(campaigns.stationId, stationId),
          eq(campaigns.name, input.name),
          input.id ? ne(campaigns.id, input.id) : undefined
        )
      )
      .get()
    if (duplicate) {
      throw new Error('Ya existe una campaña con ese nombre.')
    }

    let id = input.id ?? 0
    if (id) {
      const existing = tx.select().from(campaigns).where(eq(campaigns.id, id)).get()
      if (!existing) {
        throw new Error('La campaña no existe.')
      }
      tx.update(campaigns)
        .set({
          advertiserId,
          name: input.name,
          startDate: input.startDate,
          endDate: input.endDate,
          priority: input.priority,
          active: input.active ? 1 : 0
        })
        .where(eq(campaigns.id, id))
        .run()
    } else {
      const created = tx
        .insert(campaigns)
        .values({
          stationId,
          advertiserId,
          name: input.name,
          startDate: input.startDate,
          endDate: input.endDate,
          priority: input.priority,
          active: input.active ? 1 : 0
        })
        .returning()
        .get()
      id = created.id
    }

    tx.delete(campaignMedia).where(eq(campaignMedia.campaignId, id)).run()
    for (const mediaId of input.mediaIds) {
      const mediaRow = tx.select({ id: media.id }).from(media).where(eq(media.id, mediaId)).get()
      if (!mediaRow) {
        throw new Error('Uno de los audios seleccionados no existe.')
      }
      tx.insert(campaignMedia).values({ campaignId: id, mediaId }).run()
    }

    tx.delete(adRules).where(eq(adRules.campaignId, id)).run()
    tx.insert(adRules)
      .values({
        campaignId: id,
        daysOfWeek: input.rule.daysOfWeek,
        startTime: input.rule.startTime,
        endTime: input.rule.endTime,
        maxPerHour: input.rule.maxPerHour,
        maxPerDay: input.rule.maxPerDay,
        minSeparationMinutes: input.rule.minSeparationMinutes
      })
      .run()

    return id
  })

  writeAudit(
    db,
    stationId,
    input.id ? 'editar_campaña' : 'crear_campaña',
    'campaigns',
    campaignId,
    input.name
  )
  return campaignId
}

export function deleteCampaign(db: Db, id: number): void {
  const campaign = db.select().from(campaigns).where(eq(campaigns.id, id)).get()
  if (!campaign) {
    throw new Error('La campaña no existe.')
  }
  db.transaction((tx) => {
    tx.delete(adRules).where(eq(adRules.campaignId, id)).run()
    tx.delete(campaignMedia).where(eq(campaignMedia.campaignId, id)).run()
    tx.delete(campaigns).where(eq(campaigns.id, id)).run()
  })
  writeAudit(db, campaign.stationId, 'eliminar_campaña', 'campaigns', id, campaign.name)
}

// ---------- Configuración e incidencias ----------

export function updateSettings(db: Db, input: SettingsInput): ReturnType<typeof getAppSettings> {
  const stationId = getStationId(db)
  const values = [
    ['station_name', input.stationName],
    ['timezone', input.timezone],
    ['crossfade_ms', String(input.crossfadeMs)],
    ['volume', String(input.volume)]
  ] as const

  db.transaction((tx) => {
    for (const [key, value] of values) {
      tx.insert(settings)
        .values({ stationId, key, value })
        .onConflictDoUpdate({
          target: [settings.stationId, settings.key],
          set: { value }
        })
        .run()
    }
  })
  writeAudit(db, stationId, 'actualizar_configuracion', 'settings', null, input.stationName)
  return getAppSettings(db)
}

export function resolveIncident(db: Db, id: number): void {
  const incident = db.select().from(incidents).where(eq(incidents.id, id)).get()
  if (!incident) {
    throw new Error('La incidencia no existe.')
  }
  if (!incident.resolvedAt) {
    db.update(incidents).set({ resolvedAt: Date.now() }).where(eq(incidents.id, id)).run()
    writeAudit(db, incident.stationId, 'resolver_incidencia', 'incidents', id, incident.message)
  }
}
