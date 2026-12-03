import { asc, count, desc, eq, inArray, isNull } from 'drizzle-orm'
import type {
  AppSettings,
  CampaignMediaRef,
  CampaignStatus,
  CampaignSummary,
  MediaItem,
  PlayLogInput,
  PlayLogRecord,
  PublishedSchedule,
  ReportIncident,
  ReportPlay,
  ReportSummary,
  ScheduleItem
} from '../../shared/types/domain'
import type { Db } from './client'
import {
  adRules,
  advertisers,
  campaignMedia,
  campaigns,
  incidents,
  media,
  playLog,
  playSessions,
  programs,
  scheduleVersions,
  settings,
  blocks,
  blockItems,
  users
} from './schema'

export function listMedia(db: Db): MediaItem[] {
  return db
    .select()
    .from(media)
    .orderBy(asc(media.title))
    .all()
    .map((row) => ({
      id: row.id,
      title: row.title,
      artist: row.artist,
      genre: row.genre,
      type: row.type,
      durationMs: row.durationMs,
      cueInMs: row.cueInMs,
      cueOutMs: row.cueOutMs,
      fadeInMs: row.fadeInMs,
      fadeOutMs: row.fadeOutMs,
      storageKey: row.storageKey,
      status: row.status,
      fileHash: row.fileHash
    }))
}

export function getPublishedSchedule(db: Db): PublishedSchedule {
  const version = db
    .select()
    .from(scheduleVersions)
    .where(eq(scheduleVersions.status, 'publicada'))
    .orderBy(desc(scheduleVersions.publishedAt))
    .get()

  const draftCount = Number(
    db
      .select({ value: count() })
      .from(scheduleVersions)
      .where(eq(scheduleVersions.status, 'borrador'))
      .get()?.value ?? 0
  )

  if (!version) {
    return { version: null, blocks: [], draftCount }
  }

  const blockRows = db
    .select({
      id: blocks.id,
      dayOfWeek: blocks.dayOfWeek,
      startTime: blocks.startTime,
      endTime: blocks.endTime,
      programId: blocks.programId,
      programName: programs.name
    })
    .from(blocks)
    .leftJoin(programs, eq(blocks.programId, programs.id))
    .where(eq(blocks.scheduleVersionId, version.id))
    .orderBy(asc(blocks.dayOfWeek), asc(blocks.startTime))
    .all()

  const blockIds = blockRows.map((block) => block.id)
  const itemRows = blockIds.length
    ? db
        .select({
          id: blockItems.id,
          blockId: blockItems.blockId,
          mediaId: blockItems.mediaId,
          position: blockItems.position,
          scheduledTime: blockItems.scheduledTime,
          title: media.title,
          artist: media.artist,
          durationMs: media.durationMs,
          type: media.type,
          storageKey: media.storageKey,
          status: media.status
        })
        .from(blockItems)
        .innerJoin(media, eq(blockItems.mediaId, media.id))
        .where(inArray(blockItems.blockId, blockIds))
        .orderBy(asc(blockItems.blockId), asc(blockItems.position))
        .all()
    : []

  const itemsByBlock = new Map<number, ScheduleItem[]>()
  for (const item of itemRows) {
    const list = itemsByBlock.get(item.blockId) ?? []
    list.push({
      id: item.id,
      mediaId: item.mediaId,
      position: item.position,
      scheduledTime: item.scheduledTime,
      title: item.title,
      artist: item.artist,
      durationMs: item.durationMs,
      type: item.type,
      storageKey: item.storageKey,
      status: item.status
    })
    itemsByBlock.set(item.blockId, list)
  }

  return {
    version: {
      id: version.id,
      name: version.name,
      status: version.status,
      createdAt: version.createdAt,
      publishedAt: version.publishedAt
    },
    blocks: blockRows.map((block) => ({
      ...block,
      items: itemsByBlock.get(block.id) ?? []
    })),
    draftCount
  }
}

export function listCampaigns(db: Db): CampaignSummary[] {
  const now = Date.now()
  const rows = db
    .select({
      id: campaigns.id,
      name: campaigns.name,
      startDate: campaigns.startDate,
      endDate: campaigns.endDate,
      priority: campaigns.priority,
      active: campaigns.active,
      advertiserName: advertisers.name
    })
    .from(campaigns)
    .innerJoin(advertisers, eq(campaigns.advertiserId, advertisers.id))
    .orderBy(desc(campaigns.startDate))
    .all()

  const campaignIds = rows.map((row) => row.id)
  const mediaRows = campaignIds.length
    ? db
        .select({
          campaignId: campaignMedia.campaignId,
          id: media.id,
          title: media.title,
          type: media.type
        })
        .from(campaignMedia)
        .innerJoin(media, eq(campaignMedia.mediaId, media.id))
        .where(inArray(campaignMedia.campaignId, campaignIds))
        .all()
    : []
  const ruleRows = campaignIds.length
    ? db
        .select({ campaignId: adRules.campaignId, value: count() })
        .from(adRules)
        .where(inArray(adRules.campaignId, campaignIds))
        .groupBy(adRules.campaignId)
        .all()
    : []

  const mediaByCampaign = new Map<number, CampaignMediaRef[]>()
  for (const item of mediaRows) {
    const list = mediaByCampaign.get(item.campaignId) ?? []
    list.push({ id: item.id, title: item.title, type: item.type })
    mediaByCampaign.set(item.campaignId, list)
  }
  const rulesByCampaign = new Map(ruleRows.map((row) => [row.campaignId, Number(row.value)]))

  return rows.map((row) => {
    const status: CampaignStatus = !row.active
      ? 'inactiva'
      : now < row.startDate
        ? 'programada'
        : now > row.endDate
          ? 'vencida'
          : 'activa'

    return {
      id: row.id,
      name: row.name,
      advertiserName: row.advertiserName,
      startDate: row.startDate,
      endDate: row.endDate,
      priority: row.priority,
      active: Boolean(row.active),
      status,
      media: mediaByCampaign.get(row.id) ?? [],
      ruleCount: rulesByCampaign.get(row.id) ?? 0
    }
  })
}

export function getReportSummary(db: Db): ReportSummary {
  const emissions = Number(db.select({ value: count() }).from(playLog).get()?.value ?? 0)
  const adsPlayed = Number(
    db
      .select({ value: count() })
      .from(playLog)
      .innerJoin(media, eq(playLog.mediaId, media.id))
      .where(inArray(media.type, ['cuna', 'promo']))
      .get()?.value ?? 0
  )
  const openIncidents = Number(
    db.select({ value: count() }).from(incidents).where(isNull(incidents.resolvedAt)).get()
      ?.value ?? 0
  )
  const completed = Number(
    db.select({ value: count() }).from(playLog).where(eq(playLog.status, 'completo')).get()
      ?.value ?? 0
  )

  const recentPlays: ReportPlay[] = db
    .select({
      id: playLog.id,
      mediaTitle: media.title,
      mediaType: media.type,
      startedAt: playLog.startedAt,
      endedAt: playLog.endedAt,
      durationMs: playLog.durationMs,
      status: playLog.status,
      reason: playLog.reason
    })
    .from(playLog)
    .innerJoin(media, eq(playLog.mediaId, media.id))
    .orderBy(desc(playLog.startedAt))
    .limit(12)
    .all()

  const incidentList: ReportIncident[] = db
    .select()
    .from(incidents)
    .orderBy(desc(incidents.createdAt))
    .limit(8)
    .all()
    .map((row) => ({
      id: row.id,
      message: row.message,
      severity: row.severity,
      createdAt: row.createdAt,
      resolvedAt: row.resolvedAt
    }))

  return {
    emissions,
    adsPlayed,
    openIncidents,
    compliance: emissions > 0 ? Math.round((completed / emissions) * 100) : 0,
    recentPlays,
    incidents: incidentList
  }
}

export function createPlayLog(db: Db, input: PlayLogInput): PlayLogRecord {
  if (!Number.isInteger(input.mediaId) || input.mediaId <= 0) {
    throw new Error('Medio no válido.')
  }
  if (!Number.isFinite(input.startedAt) || input.startedAt <= 0) {
    throw new Error('Fecha de inicio no válida.')
  }

  const mediaRow = db
    .select({ id: media.id, stationId: media.stationId })
    .from(media)
    .where(eq(media.id, input.mediaId))
    .get()
  if (!mediaRow) {
    throw new Error('El medio no existe.')
  }

  const userId = db.select({ id: users.id }).from(users).get()?.id
  if (!userId) {
    throw new Error('No hay usuarios registrados.')
  }

  let session = db
    .select()
    .from(playSessions)
    .where(isNull(playSessions.endedAt))
    .orderBy(desc(playSessions.startedAt))
    .get()

  if (!session) {
    session = db
      .insert(playSessions)
      .values({
        stationId: mediaRow.stationId,
        userId,
        startedAt: input.startedAt
      })
      .returning()
      .get()
  }

  const record = db
    .insert(playLog)
    .values({
      stationId: mediaRow.stationId,
      sessionId: session.id,
      mediaId: mediaRow.id,
      blockId: input.blockId ?? null,
      scheduledAt: input.scheduledAt ?? null,
      startedAt: input.startedAt,
      endedAt: input.endedAt ?? null,
      durationMs: input.durationMs ?? null,
      status: input.status,
      reason: input.reason ?? null,
      userId
    })
    .returning()
    .get()

  return {
    id: record.id,
    sessionId: record.sessionId,
    mediaId: record.mediaId,
    startedAt: record.startedAt,
    status: record.status
  }
}

export function getAppSettings(db: Db): AppSettings {
  const rows = db.select().from(settings).all()
  const values = new Map(rows.map((row) => [row.key, row.value]))
  return {
    stationName: values.get('station_name') ?? 'RadioFlow FM',
    timezone: values.get('timezone') ?? 'America/Caracas',
    crossfadeMs: Number(values.get('crossfade_ms') ?? 3000),
    volume: Number(values.get('volume') ?? 0.8)
  }
}
