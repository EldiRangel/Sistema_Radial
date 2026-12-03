import type { LoadAudioFileResult } from './audio'
import type {
  AppSettings,
  CampaignSummary,
  MediaItem,
  PlayLogInput,
  PlayLogRecord,
  PublishedSchedule,
  ReportSummary
} from './domain'

export interface AppInfo {
  version: string
  platform: string
  isPackaged: boolean
}

export interface RadioFlowApi {
  app: {
    getInfo: () => Promise<AppInfo>
  }
  audio: {
    loadFile: (storageKey: string) => Promise<LoadAudioFileResult>
  }
  media: {
    list: () => Promise<MediaItem[]>
  }
  schedule: {
    getPublished: () => Promise<PublishedSchedule>
  }
  campaigns: {
    list: () => Promise<CampaignSummary[]>
  }
  reports: {
    getSummary: () => Promise<ReportSummary>
  }
  play: {
    log: (entry: PlayLogInput) => Promise<PlayLogRecord>
  }
  settings: {
    get: () => Promise<AppSettings>
  }
}
