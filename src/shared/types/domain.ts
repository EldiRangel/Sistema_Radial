// Tipos de dominio compartidos entre el proceso principal, el preload y la UI.

export type MediaType = 'cancion' | 'jingle' | 'cuna' | 'promo' | 'noticia'
export type MediaStatus = 'disponible' | 'faltante'
export type ScheduleStatus = 'borrador' | 'publicada'
export type CampaignStatus = 'activa' | 'programada' | 'vencida' | 'inactiva'
export type PlayStatus = 'completo' | 'parcial' | 'saltado' | 'error'
export type IncidentSeverity = 'leve' | 'media' | 'grave'

export interface MediaItem {
  id: number
  title: string
  artist: string | null
  genre: string | null
  type: MediaType
  durationMs: number
  cueInMs: number
  cueOutMs: number
  fadeInMs: number
  fadeOutMs: number
  storageKey: string
  status: MediaStatus
  fileHash: string | null
}

export interface ScheduleItem {
  id: number
  mediaId: number
  position: number
  scheduledTime: string | null
  title: string
  artist: string | null
  durationMs: number
  type: MediaType
  storageKey: string
  status: MediaStatus
}

export interface ScheduleBlock {
  id: number
  dayOfWeek: number
  startTime: string
  endTime: string
  programId: number | null
  programName: string | null
  items: ScheduleItem[]
}

export interface ScheduleVersionInfo {
  id: number
  name: string
  status: ScheduleStatus
  createdAt: number
  publishedAt: number | null
}

export interface PublishedSchedule {
  version: ScheduleVersionInfo | null
  blocks: ScheduleBlock[]
  draftCount: number
}

export interface MediaInput {
  title: string
  artist: string | null
  genre: string | null
  type: MediaType
  cueInMs: number
  cueOutMs: number
  fadeInMs: number
  fadeOutMs: number
}

export interface MediaImportResult {
  canceled: boolean
  imported: MediaItem[]
  errors: string[]
}

export interface ProgramOption {
  id: number
  name: string
  description: string | null
}

export interface ScheduleVersionSummary {
  id: number
  name: string
  status: ScheduleStatus
  createdAt: number
  publishedAt: number | null
  blockCount: number
  itemCount: number
}

export interface ScheduleVersionInput {
  name: string
  copyFromVersionId?: number | null
}

export interface ScheduleBlockInput {
  id?: number
  versionId: number
  programId: number | null
  dayOfWeek: number
  startTime: string
  endTime: string
}

export interface ScheduleItemInput {
  blockId: number
  mediaId: number
}

export type MoveDirection = 'up' | 'down'

export interface CampaignMediaRef {
  id: number
  title: string
  type: MediaType
}

export interface AdRuleSummary {
  id: number
  daysOfWeek: string
  startTime: string
  endTime: string
  maxPerHour: number
  maxPerDay: number
  minSeparationMinutes: number
}

export interface AdvertiserSummary {
  id: number
  name: string
  contact: string | null
  active: boolean
  campaignCount: number
}

export interface CampaignSummary {
  id: number
  name: string
  advertiserId: number
  advertiserName: string
  startDate: number
  endDate: number
  priority: number
  active: boolean
  status: CampaignStatus
  media: CampaignMediaRef[]
  rule: AdRuleSummary | null
  ruleCount: number
}

export interface CampaignInput {
  id?: number
  advertiserId?: number
  advertiserName?: string
  advertiserContact?: string | null
  name: string
  startDate: number
  endDate: number
  priority: number
  active: boolean
  mediaIds: number[]
  rule: Omit<AdRuleSummary, 'id'>
}

export interface ReportPlay {
  id: number
  mediaTitle: string
  mediaType: MediaType
  startedAt: number
  endedAt: number | null
  durationMs: number | null
  status: PlayStatus
  reason: string | null
}

export interface ReportIncident {
  id: number
  message: string
  severity: IncidentSeverity
  createdAt: number
  resolvedAt: number | null
}

export interface ReportSummary {
  emissions: number
  adsPlayed: number
  openIncidents: number
  compliance: number
  recentPlays: ReportPlay[]
  incidents: ReportIncident[]
}

export interface PlayLogInput {
  mediaId: number
  blockId?: number | null
  scheduledAt?: number | null
  startedAt: number
  endedAt?: number | null
  durationMs?: number | null
  status: PlayStatus
  reason?: string | null
}

export interface PlayLogRecord {
  id: number
  sessionId: number
  mediaId: number
  startedAt: number
  status: PlayStatus
}

export interface AppSettings {
  stationName: string
  timezone: string
  crossfadeMs: number
  volume: number
}

export interface SettingsInput {
  stationName: string
  timezone: string
  crossfadeMs: number
  volume: number
}
