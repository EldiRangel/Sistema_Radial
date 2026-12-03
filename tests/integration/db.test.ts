import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openDb, runMigrations } from '../../src/main/db/client'
import { ensureMediaFiles } from '../../src/main/db/media-files'
import {
  createPlayLog,
  getAppSettings,
  getPublishedSchedule,
  getReportSummary,
  listCampaigns,
  listMedia
} from '../../src/main/db/queries'
import { seed } from '../../src/main/db/seed'
import {
  advertisers,
  blockItems,
  blocks,
  campaigns,
  media,
  playLog,
  programs,
  scheduleVersions,
  settings,
  stations,
  users
} from '../../src/main/db/schema'

function createDatabase() {
  const db = openDb(':memory:')
  runMigrations(db)
  return db
}

describe('base de datos', () => {
  it('se crea desde cero y el seed se puede correr dos veces', () => {
    const db = createDatabase()

    seed(db)
    seed(db)

    expect(db.select().from(stations).all()).toHaveLength(1)
    expect(db.select().from(users).all()).toHaveLength(2)
    expect(db.select().from(media).all()).toHaveLength(20)
    expect(db.select().from(programs).all()).toHaveLength(6)
    expect(db.select().from(scheduleVersions).all()).toHaveLength(2)
    expect(db.select().from(blocks).all()).toHaveLength(21)
    expect(db.select().from(advertisers).all()).toHaveLength(4)
    expect(db.select().from(campaigns).all()).toHaveLength(4)
    expect(db.select().from(settings).all()).toHaveLength(4)
    expect(db.select().from(playLog).all()).toHaveLength(10)
    expect(db.select().from(blockItems).all().length).toBeGreaterThan(80)
  })

  it('no guarda rutas absolutas en storage_key', () => {
    const db = createDatabase()
    seed(db)

    for (const item of db.select().from(media).all()) {
      expect(item.storageKey).not.toMatch(/^[A-Za-z]:|^[\\/]/)
    }
  })

  it('expone la biblioteca, la parrilla publicada y las campañas', () => {
    const db = createDatabase()
    seed(db)

    const library = listMedia(db)
    expect(library).toHaveLength(20)
    expect(library.filter((item) => item.status === 'faltante')).toHaveLength(1)

    const schedule = getPublishedSchedule(db)
    expect(schedule.version?.status).toBe('publicada')
    expect(schedule.blocks).toHaveLength(20)
    expect(schedule.draftCount).toBe(1)
    expect(schedule.blocks[0]?.items.length).toBeGreaterThan(0)
    expect(schedule.blocks[0]?.programName).toBe('Amanecer RadioFlow')

    const campaignList = listCampaigns(db)
    expect(campaignList).toHaveLength(4)
    expect(campaignList.every((campaign) => campaign.status === 'activa')).toBe(true)
    expect(campaignList.every((campaign) => campaign.media.length === 1)).toBe(true)
    expect(campaignList.every((campaign) => campaign.ruleCount === 1)).toBe(true)
  })

  it('calcula reportes y registra nuevas emisiones', () => {
    const db = createDatabase()
    seed(db)

    const summary = getReportSummary(db)
    expect(summary.emissions).toBe(10)
    expect(summary.adsPlayed).toBe(3)
    expect(summary.openIncidents).toBe(1)
    expect(summary.compliance).toBe(70)
    expect(summary.recentPlays).toHaveLength(10)

    const firstMedia = listMedia(db)[0]
    expect(firstMedia).toBeDefined()
    const record = createPlayLog(db, {
      mediaId: firstMedia!.id,
      startedAt: Date.now(),
      endedAt: Date.now() + firstMedia!.durationMs,
      durationMs: firstMedia!.durationMs,
      status: 'completo'
    })
    expect(record.id).toBeGreaterThan(0)
    expect(getReportSummary(db).emissions).toBe(11)
  })

  it('genera los WAV de demostración y sincroniza estado y hash', async () => {
    const db = createDatabase()
    seed(db)
    const mediaRoot = await mkdtemp(join(tmpdir(), 'radioflow-media-'))

    try {
      await ensureMediaFiles(db, mediaRoot)

      const rows = db.select().from(media).all()
      expect(rows.filter((row) => row.status === 'disponible')).toHaveLength(19)
      expect(rows.filter((row) => row.status === 'faltante')).toHaveLength(1)
      expect(rows.filter((row) => row.fileHash !== null)).toHaveLength(19)

      const available = rows.find((row) => row.status === 'disponible')
      expect(available).toBeDefined()
      const info = await stat(join(mediaRoot, ...available!.storageKey.split('/')))
      expect(info.size).toBeGreaterThan(44)
    } finally {
      await rm(mediaRoot, { recursive: true, force: true })
    }
  })

  it('devuelve la configuración de la emisora', () => {
    const db = createDatabase()
    seed(db)

    expect(getAppSettings(db)).toMatchObject({
      stationName: 'RadioFlow FM',
      timezone: 'America/Caracas',
      crossfadeMs: 3000,
      volume: 0.8
    })
  })
})
