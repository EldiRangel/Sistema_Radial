import { describe, expect, it } from 'vitest'
import { openDb, runMigrations } from '../../src/main/db/client'
import {
  addScheduleItem,
  createMediaRecord,
  createScheduleVersion,
  deleteCampaign,
  deleteMedia,
  deleteScheduleVersion,
  moveScheduleItem,
  publishScheduleVersion,
  removeScheduleItem,
  resolveIncident,
  saveCampaign,
  saveScheduleBlock,
  updateMedia,
  updateSettings
} from '../../src/main/db/mutations'
import {
  getAppSettings,
  getPublishedSchedule,
  getReportSummary,
  getScheduleVersion,
  listAdvertisers,
  listCampaigns,
  listMedia,
  listScheduleVersions
} from '../../src/main/db/queries'
import { seed } from '../../src/main/db/seed'
import { incidents, media, playLog, stations } from '../../src/main/db/schema'

function createSeededDb() {
  const db = openDb(':memory:')
  runMigrations(db)
  seed(db)
  return db
}

describe('mutaciones de la base de datos', () => {
  it('edita audios y protege los que ya tienen emisiones', () => {
    const db = createSeededDb()
    const playedMediaId = db.select({ mediaId: playLog.mediaId }).from(playLog).get()!.mediaId
    const item = listMedia(db).find((mediaItem) => mediaItem.id === playedMediaId)
    expect(item).toBeDefined()

    const updated = updateMedia(db, item!.id, {
      title: 'Título editado',
      artist: 'Artista',
      genre: 'Género',
      type: 'cancion',
      cueInMs: 500,
      cueOutMs: Math.max(500, item!.durationMs - 500),
      fadeInMs: 200,
      fadeOutMs: 300
    })
    expect(updated.title).toBe('Título editado')
    expect(updated.cueInMs).toBe(500)

    expect(() =>
      updateMedia(db, item!.id, {
        title: 'Inválido',
        artist: null,
        genre: null,
        type: 'cancion',
        cueInMs: item!.durationMs + 1,
        cueOutMs: 0,
        fadeInMs: 0,
        fadeOutMs: 0
      })
    ).toThrow()

    expect(() => deleteMedia(db, item!.id)).toThrow(/emisiones registradas/)
  })

  it('crea, actualiza y elimina audios importados', () => {
    const db = createSeededDb()
    const station = db.select().from(stations).get()
    expect(station).toBeDefined()

    const created = createMediaRecord(db, {
      stationId: station!.id,
      title: 'Audio importado',
      artist: null,
      genre: null,
      type: 'promo',
      durationMs: 15_000,
      storageKey: 'promos/audio-importado.wav',
      fileHash: 'hash-de-prueba'
    })
    expect(listMedia(db)).toHaveLength(21)

    const removed = deleteMedia(db, created.id)
    expect(removed.storageKey).toBe('promos/audio-importado.wav')
    expect(listMedia(db)).toHaveLength(20)
    expect(db.select().from(media).all()).toHaveLength(20)
  })

  it('versiona la parrilla, detecta solapamientos y publica bloques', () => {
    const db = createSeededDb()
    const versions = listScheduleVersions(db)
    const published = versions.find((version) => version.status === 'publicada')
    expect(published).toBeDefined()

    const copyId = createScheduleVersion(db, {
      name: 'Copia de prueba',
      copyFromVersionId: published!.id
    })
    const copy = getScheduleVersion(db, copyId)
    expect(copy.blocks).toHaveLength(20)

    expect(() =>
      saveScheduleBlock(db, {
        versionId: copyId,
        programId: null,
        dayOfWeek: 1,
        startTime: '06:30',
        endTime: '07:30'
      })
    ).toThrow(/solapa/)

    const blockId = saveScheduleBlock(db, {
      versionId: copyId,
      programId: null,
      dayOfWeek: 7,
      startTime: '23:00',
      endTime: '23:59'
    })
    const firstMedia = listMedia(db)[0]!
    const itemId = addScheduleItem(db, { blockId, mediaId: firstMedia.id })
    const itemId2 = addScheduleItem(db, { blockId, mediaId: listMedia(db)[1]!.id })

    moveScheduleItem(db, itemId2, 'up')
    const moved = getScheduleVersion(db, copyId).blocks.find((block) => block.id === blockId)
    expect(moved?.items.map((item) => item.id)).toEqual([itemId2, itemId])

    removeScheduleItem(db, itemId)
    const remaining = getScheduleVersion(db, copyId).blocks.find((block) => block.id === blockId)
    expect(remaining?.items).toHaveLength(1)
    expect(remaining?.items[0]?.position).toBe(1)

    publishScheduleVersion(db, copyId)
    expect(getPublishedSchedule(db).version?.id).toBe(copyId)

    const emptyDraft = createScheduleVersion(db, { name: 'Borrador vacío' })
    expect(() => publishScheduleVersion(db, emptyDraft)).toThrow(/al menos un bloque/)
    deleteScheduleVersion(db, emptyDraft)
    expect(listScheduleVersions(db).some((version) => version.id === emptyDraft)).toBe(false)
  })

  it('gestiona anunciantes, campañas y reglas de pauta', () => {
    const db = createSeededDb()
    const mediaIds = listMedia(db)
      .slice(0, 2)
      .map((item) => item.id)

    const campaignId = saveCampaign(db, {
      advertiserName: 'Anunciante Nuevo',
      advertiserContact: 'contacto@ejemplo.com',
      name: 'Campaña Nueva',
      startDate: Date.now(),
      endDate: Date.now() + 86_400_000,
      priority: 9,
      active: true,
      mediaIds,
      rule: {
        daysOfWeek: '1,3,5',
        startTime: '07:00',
        endTime: '20:00',
        maxPerHour: 3,
        maxPerDay: 15,
        minSeparationMinutes: 20
      }
    })

    const campaigns = listCampaigns(db)
    expect(campaigns).toHaveLength(5)
    const created = campaigns.find((campaign) => campaign.id === campaignId)
    expect(created?.advertiserName).toBe('Anunciante Nuevo')
    expect(created?.media).toHaveLength(2)
    expect(created?.rule?.daysOfWeek).toBe('1,3,5')
    expect(listAdvertisers(db).some((advertiser) => advertiser.name === 'Anunciante Nuevo')).toBe(
      true
    )

    saveCampaign(db, {
      id: campaignId,
      advertiserId: created!.advertiserId,
      name: 'Campaña Nueva editada',
      startDate: Date.now(),
      endDate: Date.now() + 172_800_000,
      priority: 4,
      active: false,
      mediaIds: [mediaIds[0]!],
      rule: {
        daysOfWeek: '2,4',
        startTime: '08:00',
        endTime: '18:00',
        maxPerHour: 1,
        maxPerDay: 5,
        minSeparationMinutes: 60
      }
    })
    const edited = listCampaigns(db).find((campaign) => campaign.id === campaignId)
    expect(edited?.name).toBe('Campaña Nueva editada')
    expect(edited?.status).toBe('inactiva')
    expect(edited?.media).toHaveLength(1)

    expect(() =>
      saveCampaign(db, {
        advertiserName: 'Otro',
        name: 'Campaña Nueva editada',
        startDate: Date.now(),
        endDate: Date.now() + 86_400_000,
        priority: 1,
        active: true,
        mediaIds: [],
        rule: {
          daysOfWeek: '1',
          startTime: '06:00',
          endTime: '07:00',
          maxPerHour: 1,
          maxPerDay: 1,
          minSeparationMinutes: 1
        }
      })
    ).toThrow(/Ya existe una campaña/)

    deleteCampaign(db, campaignId)
    expect(listCampaigns(db)).toHaveLength(4)
  })

  it('actualiza la configuración y resuelve incidencias', () => {
    const db = createSeededDb()
    expect(
      updateSettings(db, {
        stationName: 'RadioFlow Pruebas',
        timezone: 'UTC',
        crossfadeMs: 1500,
        volume: 0.65
      })
    ).toEqual({
      stationName: 'RadioFlow Pruebas',
      timezone: 'UTC',
      crossfadeMs: 1500,
      volume: 0.65
    })
    expect(getAppSettings(db).stationName).toBe('RadioFlow Pruebas')

    const openIncident = db
      .select()
      .from(incidents)
      .all()
      .find((incident) => !incident.resolvedAt)
    expect(openIncident).toBeDefined()
    expect(getReportSummary(db).openIncidents).toBe(1)
    resolveIncident(db, openIncident!.id)
    expect(getReportSummary(db).openIncidents).toBe(0)
  })
})
