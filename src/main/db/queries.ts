import { asc, count, desc, eq, inArray, isNull } from 'drizzle-orm'
import type {
  AdRuleSummary,
  AdvertiserSummary,
  AppSettings,
  CampaignMediaRef,
  CampaignStatus,
  CampaignSummary,
  MediaItem,
  PlayLogInput,
  PlayLogRecord,
  ProgramOption,
  PublishedSchedule,
  ReportIncident,
  ReportPlay,
  ReportSummary,
  ScheduleBlock,
  ScheduleItem,
  ScheduleVersionInfo,
  ScheduleVersionSummary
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

function toMediaItem(row: typeof media.$inferSelect): MediaItem {
  return {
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
  }
}

export function listMedia(db: Db): MediaItem[] {
  return db.select().from(media).orderBy(asc(media.title)).all().map(toMediaItem)
}

export function getMediaById(db: Db, id: number): MediaItem | null {
  const row = db.select().from(media).where(eq(media.id, id)).get()
  return row ? toMediaItem(row) : null
}

export function listPrograms(db: Db): ProgramOption[] {
  return db
    .select({ id: programs.id, name: programs.name, description: programs.description })
    .from(programs)
    .orderBy(asc(programs.name))
    .all()
}

export function listScheduleVersions(db: Db): ScheduleVersionSummary[] {
  const versions = db
    .select()
    .from(scheduleVersions)
    .orderBy(desc(scheduleVersions.createdAt))
    .all()
  const blockRows = db
    .select({ id: blocks.id, scheduleVersionId: blocks.scheduleVersionId })
    .from(blocks)
    .all()
  const itemRows = db.select({ blockId: blockItems.blockId }).from(blockItems).all()
  const itemsByBlock = new Map<number, number>()
  for (const item of itemRows) {
    itemsByBlock.set(item.blockId, (itemsByBlock.get(item.blockId) ?? 0) + 1)
  }

  return versions.map((version) => {
    const versionBlocks = blockRows.filter((block) => block.scheduleVersionId === version.id)
    const itemCount = versionBlocks.reduce(
      (total, block) => total + (itemsByBlock.get(block.id) ?? 0),
      0
    )
    return {
      id: version.id,
      name: version.name,
      status: version.status,
      createdAt: version.createdAt,
      publishedAt: version.publishedAt,
      blockCount: versionBlocks.length,
      itemCount
    }
  })
}

function toVersionInfo(version: typeof scheduleVersions.$inferSelect): ScheduleVersionInfo {
  return {
    id: version.id,
    name: version.name,
    status: version.status,
    createdAt: version.createdAt,
    publishedAt: version.publishedAt
  }
}

function loadScheduleBlocks(db: Db, versionId: number): ScheduleBlock[] {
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
    .where(eq(blocks.scheduleVersionId, versionId))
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

  return blockRows.map((block) => ({
    ...block,
    items: itemsByBlock.get(block.id) ?? []
  }))
}

function countDraftVersions(db: Db): number {
  return Number(
    db
      .select({ value: count() })
      .from(scheduleVersions)
      .where(eq(scheduleVersions.status, 'borrador'))
      .get()?.value ?? 0
  )
}

export function getPublishedSchedule(db: Db): PublishedSchedule {
  const version = db
    .select()
    .from(scheduleVersions)
    .where(eq(scheduleVersions.status, 'publicada'))
    .orderBy(desc(scheduleVersions.publishedAt))
    .get()

  const draftCount = countDraftVersions(db)
  if (!version) {
    return { version: null, blocks: [], draftCount }
  }

  return {
    version: toVersionInfo(version),
    blocks: loadScheduleBlocks(db, version.id),
    draftCount
  }
}

export function getScheduleVersion(db: Db, id: number): PublishedSchedule {
  const version = db.select().from(scheduleVersions).where(eq(scheduleVersions.id, id)).get()
  if (!version) {
    throw new Error('La parrilla no existe.')
  }
  return {
    version: toVersionInfo(version),
    blocks: loadScheduleBlocks(db, version.id),
    draftCount: countDraftVersions(db)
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
      advertiserId: advertisers.id,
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
        .select()
        .from(adRules)
        .where(inArray(adRules.campaignId, campaignIds))
        .orderBy(asc(adRules.id))
        .all()
    : []

  const mediaByCampaign = new Map<number, CampaignMediaRef[]>()
  for (const item of mediaRows) {
    const list = mediaByCampaign.get(item.campaignId) ?? []
    list.push({ id: item.id, title: item.title, type: item.type })
    mediaByCampaign.set(item.campaignId, list)
  }
  const rulesByCampaign = new Map<number, AdRuleSummary[]>()
  for (const rule of ruleRows) {
    const list = rulesByCampaign.get(rule.campaignId) ?? []
    list.push({
      id: rule.id,
      daysOfWeek: rule.daysOfWeek,
      startTime: rule.startTime,
      endTime: rule.endTime,
      maxPerHour: rule.maxPerHour,
      maxPerDay: rule.maxPerDay,
      minSeparationMinutes: rule.minSeparationMinutes
    })
    rulesByCampaign.set(rule.campaignId, list)
  }

  return rows.map((row) => {
    const status: CampaignStatus = !row.active
      ? 'inactiva'
      : now < row.startDate
        ? 'programada'
        : now > row.endDate
          ? 'vencida'
          : 'activa'
    const rules = rulesByCampaign.get(row.id) ?? []

    return {
      id: row.id,
      name: row.name,
      advertiserId: row.advertiserId,
      advertiserName: row.advertiserName,
      startDate: row.startDate,
      endDate: row.endDate,
      priority: row.priority,
      active: Boolean(row.active),
      status,
      media: mediaByCampaign.get(row.id) ?? [],
      rule: rules[0] ?? null,
      ruleCount: rules.length
    }
  })
}

export function listAdvertisers(db: Db): AdvertiserSummary[] {
  const rows = db.select().from(advertisers).orderBy(asc(advertisers.name)).all()
  const counts = db
    .select({ advertiserId: campaigns.advertiserId, value: count() })
    .from(campaigns)
    .groupBy(campaigns.advertiserId)
    .all()
  const countByAdvertiser = new Map(counts.map((row) => [row.advertiserId, Number(row.value)]))

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    contact: row.contact,
    active: Boolean(row.active),
    campaignCount: countByAdvertiser.get(row.id) ?? 0
  }))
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
