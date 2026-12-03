import { randomBytes, scryptSync } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { Db } from './client'
import { DEMO_DRAFT_BLOCK, DEMO_MEDIA, DEMO_PROGRAMS, DEMO_SCHEDULE } from './demo-data'
import type { DemoBlock } from './demo-data'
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
  playSessions,
  programs,
  scheduleVersions,
  settings,
  stations,
  users
} from './schema'

const DAY = 86_400_000

function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`
}

const ADVERTISERS = [
  { name: 'Supermercado Central', contact: 'ventas@supermercadocentral.com' },
  { name: 'Ferretería El Tornillo', contact: 'pedidos@eltornillo.com' },
  { name: 'Panadería La Espiga', contact: 'contacto@laespiga.com' },
  { name: 'Clínica San Rafael', contact: 'mercadeo@clinicasanrafael.com' }
] as const

interface CampaignDef {
  name: string
  advertiser: string
  startOffsetDays: number
  endOffsetDays: number
  priority: number
  active: boolean
  mediaKeys: readonly string[]
  rule: {
    daysOfWeek: string
    startTime: string
    endTime: string
    maxPerHour: number
    maxPerDay: number
    minSeparationMinutes: number
  }
}

const CAMPAIGNS: readonly CampaignDef[] = [
  {
    name: 'Supermercado Central - Diciembre',
    advertiser: 'Supermercado Central',
    startOffsetDays: -12,
    endOffsetDays: 18,
    priority: 10,
    active: true,
    mediaKeys: ['cunas/supermercado-central.wav'],
    rule: {
      daysOfWeek: '1,2,3,4,5,6,7',
      startTime: '06:00',
      endTime: '22:00',
      maxPerHour: 3,
      maxPerDay: 24,
      minSeparationMinutes: 20
    }
  },
  {
    name: 'Ferretería El Tornillo - Semana',
    advertiser: 'Ferretería El Tornillo',
    startOffsetDays: -4,
    endOffsetDays: 10,
    priority: 6,
    active: true,
    mediaKeys: ['cunas/ferreteria-el-tornillo.wav'],
    rule: {
      daysOfWeek: '1,2,3,4,5',
      startTime: '07:00',
      endTime: '19:00',
      maxPerHour: 2,
      maxPerDay: 12,
      minSeparationMinutes: 30
    }
  },
  {
    name: 'Panadería La Espiga - Mañanas',
    advertiser: 'Panadería La Espiga',
    startOffsetDays: -20,
    endOffsetDays: 25,
    priority: 5,
    active: true,
    mediaKeys: ['cunas/panaderia-la-espiga.wav'],
    rule: {
      daysOfWeek: '1,2,3,4,5,6',
      startTime: '06:00',
      endTime: '12:00',
      maxPerHour: 2,
      maxPerDay: 10,
      minSeparationMinutes: 30
    }
  },
  {
    name: 'Clínica San Rafael - Institucional',
    advertiser: 'Clínica San Rafael',
    startOffsetDays: -7,
    endOffsetDays: 30,
    priority: 4,
    active: true,
    mediaKeys: ['cunas/clinica-san-rafael.wav'],
    rule: {
      daysOfWeek: '1,2,3,4,5,6,7',
      startTime: '08:00',
      endTime: '20:00',
      maxPerHour: 1,
      maxPerDay: 8,
      minSeparationMinutes: 45
    }
  }
]

const PLAY_LOG_SEED = [
  { key: 'musica/luz-de-ciudad.wav', status: 'completo', minutesAgo: 92, reason: null },
  { key: 'cunas/supermercado-central.wav', status: 'completo', minutesAgo: 90, reason: null },
  { key: 'jingles/cafe-noticias.wav', status: 'completo', minutesAgo: 88, reason: null },
  {
    key: 'musica/camino-al-mar.wav',
    status: 'parcial',
    minutesAgo: 76,
    reason: 'Corte manual del operador'
  },
  { key: 'cunas/ferreteria-el-tornillo.wav', status: 'completo', minutesAgo: 74, reason: null },
  {
    key: 'noticias/boletin-mediodia.wav',
    status: 'error',
    minutesAgo: 61,
    reason: 'Archivo no disponible'
  },
  { key: 'musica/noche-electrica.wav', status: 'completo', minutesAgo: 55, reason: null },
  { key: 'cunas/clinica-san-rafael.wav', status: 'completo', minutesAgo: 52, reason: null },
  {
    key: 'musica/corazon-de-acero.wav',
    status: 'saltado',
    minutesAgo: 40,
    reason: 'Fuera de pauta'
  },
  { key: 'musica/cielo-abierto.wav', status: 'completo', minutesAgo: 34, reason: null }
] as const

export function seed(db: Db) {
  db.transaction((tx) => {
    let station = tx.select().from(stations).get()
    if (!station) {
      station = tx.insert(stations).values({ name: 'RadioFlow FM' }).returning().get()
    }
    const stationId = station.id

    tx.insert(users)
      .values([
        {
          stationId,
          username: 'operador',
          passwordHash: hashPassword('operador123'), // solo para pruebas
          role: 'operador'
        },
        {
          stationId,
          username: 'admin',
          passwordHash: hashPassword('admin123'), // solo para pruebas
          role: 'administrador'
        }
      ])
      .onConflictDoNothing()
      .run()

    for (const item of DEMO_MEDIA) {
      tx.insert(media)
        .values({
          stationId,
          title: item.title,
          artist: item.artist,
          genre: item.genre,
          type: item.type,
          durationMs: item.durationMs,
          storageKey: item.storageKey,
          status: item.status
        })
        .onConflictDoUpdate({
          target: [media.stationId, media.storageKey],
          set: {
            title: item.title,
            artist: item.artist,
            genre: item.genre,
            type: item.type,
            durationMs: item.durationMs
          }
        })
        .run()
    }

    tx.insert(settings)
      .values([
        { stationId, key: 'station_name', value: station.name },
        { stationId, key: 'timezone', value: station.timezone },
        { stationId, key: 'crossfade_ms', value: '3000' },
        { stationId, key: 'volume', value: '0.8' }
      ])
      .onConflictDoNothing()
      .run()

    for (const program of DEMO_PROGRAMS) {
      tx.insert(programs)
        .values({ stationId, name: program.name, description: program.description })
        .onConflictDoUpdate({
          target: [programs.stationId, programs.name],
          set: { description: program.description }
        })
        .run()
    }

    const mediaByKey = new Map(
      tx
        .select({ id: media.id, storageKey: media.storageKey })
        .from(media)
        .all()
        .map((row) => [row.storageKey, row.id])
    )
    const programByName = new Map(
      tx
        .select({ id: programs.id, name: programs.name })
        .from(programs)
        .all()
        .map((row) => [row.name, row.id])
    )

    const insertBlocks = (versionId: number, definitions: readonly DemoBlock[]) => {
      for (const definition of definitions) {
        const block = tx
          .insert(blocks)
          .values({
            scheduleVersionId: versionId,
            programId: programByName.get(definition.program) ?? null,
            dayOfWeek: definition.dayOfWeek,
            startTime: definition.startTime,
            endTime: definition.endTime
          })
          .returning()
          .get()

        definition.items.forEach((storageKey, index) => {
          const mediaId = mediaByKey.get(storageKey)
          if (!mediaId) {
            return
          }
          tx.insert(blockItems)
            .values({ blockId: block.id, mediaId, position: index + 1 })
            .run()
        })
      }
    }

    if (!tx.select().from(scheduleVersions).get()) {
      const published = tx
        .insert(scheduleVersions)
        .values({
          stationId,
          name: 'Parrilla Semanal - Diciembre 2026',
          status: 'publicada',
          publishedAt: Date.now()
        })
        .returning()
        .get()
      insertBlocks(published.id, DEMO_SCHEDULE)

      const draft = tx
        .insert(scheduleVersions)
        .values({ stationId, name: 'Parrilla Semanal - Borrador', status: 'borrador' })
        .returning()
        .get()
      insertBlocks(draft.id, [DEMO_DRAFT_BLOCK])
    }

    const now = Date.now()
    const advertiserIds = new Map<string, number>()
    for (const advertiser of ADVERTISERS) {
      const row = tx
        .insert(advertisers)
        .values({ stationId, name: advertiser.name, contact: advertiser.contact })
        .onConflictDoUpdate({
          target: [advertisers.stationId, advertisers.name],
          set: { contact: advertiser.contact }
        })
        .returning()
        .get()
      advertiserIds.set(advertiser.name, row.id)
    }

    for (const definition of CAMPAIGNS) {
      const advertiserId = advertiserIds.get(definition.advertiser)
      if (!advertiserId) {
        continue
      }
      const campaign = tx
        .insert(campaigns)
        .values({
          stationId,
          advertiserId,
          name: definition.name,
          startDate: now + definition.startOffsetDays * DAY,
          endDate: now + definition.endOffsetDays * DAY,
          priority: definition.priority,
          active: definition.active ? 1 : 0
        })
        .onConflictDoUpdate({
          target: [campaigns.stationId, campaigns.name],
          set: {
            advertiserId,
            startDate: now + definition.startOffsetDays * DAY,
            endDate: now + definition.endOffsetDays * DAY,
            priority: definition.priority,
            active: definition.active ? 1 : 0
          }
        })
        .returning()
        .get()

      for (const storageKey of definition.mediaKeys) {
        const mediaId = mediaByKey.get(storageKey)
        if (!mediaId) {
          continue
        }
        tx.insert(campaignMedia)
          .values({ campaignId: campaign.id, mediaId })
          .onConflictDoNothing()
          .run()
      }

      if (!tx.select().from(adRules).where(eq(adRules.campaignId, campaign.id)).get()) {
        tx.insert(adRules)
          .values({
            campaignId: campaign.id,
            daysOfWeek: definition.rule.daysOfWeek,
            startTime: definition.rule.startTime,
            endTime: definition.rule.endTime,
            maxPerHour: definition.rule.maxPerHour,
            maxPerDay: definition.rule.maxPerDay,
            minSeparationMinutes: definition.rule.minSeparationMinutes
          })
          .run()
      }
    }

    if (!tx.select().from(playSessions).get()) {
      const userId = tx.select({ id: users.id }).from(users).get()?.id
      if (userId) {
        const session = tx
          .insert(playSessions)
          .values({
            stationId,
            userId,
            startedAt: now - 2 * 3_600_000,
            endedAt: now - 30 * 60_000
          })
          .returning()
          .get()

        for (const entry of PLAY_LOG_SEED) {
          const mediaRow = tx
            .select({ id: media.id, durationMs: media.durationMs })
            .from(media)
            .where(eq(media.storageKey, entry.key))
            .get()
          if (!mediaRow) {
            continue
          }
          const startedAt = now - entry.minutesAgo * 60_000
          tx.insert(playLog)
            .values({
              stationId,
              sessionId: session.id,
              mediaId: mediaRow.id,
              startedAt,
              endedAt:
                entry.status === 'completo' || entry.status === 'parcial'
                  ? startedAt + mediaRow.durationMs
                  : null,
              durationMs: entry.status === 'completo' ? mediaRow.durationMs : null,
              status: entry.status,
              reason: entry.reason,
              userId
            })
            .run()
        }

        tx.insert(incidents)
          .values([
            {
              stationId,
              sessionId: session.id,
              severity: 'media',
              message: 'Archivo faltante en la biblioteca: Promo Fin de Semana.'
            },
            {
              stationId,
              sessionId: session.id,
              severity: 'leve',
              message: 'Microcorte de 2 segundos durante la emisión.',
              resolvedAt: now - 40 * 60_000
            }
          ])
          .run()

        const publishedVersion = tx
          .select({ id: scheduleVersions.id })
          .from(scheduleVersions)
          .where(eq(scheduleVersions.status, 'publicada'))
          .get()
        tx.insert(auditLog)
          .values({
            stationId,
            userId,
            action: 'publicar_parrilla',
            entity: 'schedule_versions',
            entityId: publishedVersion?.id ?? null,
            details: 'Parrilla semanal publicada con bloques de lunes a domingo.'
          })
          .run()
      }
    }
  })
}
