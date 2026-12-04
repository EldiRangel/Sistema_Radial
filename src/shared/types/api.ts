import type { LoadAudioFileResult } from './audio'
import type {
  AdvertiserSummary,
  AppSettings,
  CampaignInput,
  CampaignSummary,
  MediaImportResult,
  MediaInput,
  MediaItem,
  MoveDirection,
  PlayLogInput,
  PlayLogRecord,
  ProgramOption,
  PublishedSchedule,
  ReportSummary,
  ScheduleBlockInput,
  ScheduleItemInput,
  ScheduleVersionInput,
  ScheduleVersionSummary,
  SettingsInput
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
    import: () => Promise<MediaImportResult>
    update: (id: number, input: MediaInput) => Promise<MediaItem>
    remove: (id: number) => Promise<void>
  }
  programs: {
    list: () => Promise<ProgramOption[]>
  }
  schedule: {
    getPublished: () => Promise<PublishedSchedule>
    listVersions: () => Promise<ScheduleVersionSummary[]>
    getVersion: (id: number) => Promise<PublishedSchedule>
    createVersion: (input: ScheduleVersionInput) => Promise<number>
    updateVersion: (id: number, name: string) => Promise<void>
    deleteVersion: (id: number) => Promise<void>
    publishVersion: (id: number) => Promise<void>
    saveBlock: (input: ScheduleBlockInput) => Promise<number>
    deleteBlock: (id: number) => Promise<void>
    addItem: (input: ScheduleItemInput) => Promise<number>
    removeItem: (id: number) => Promise<void>
    moveItem: (id: number, direction: MoveDirection) => Promise<void>
  }
  campaigns: {
    list: () => Promise<CampaignSummary[]>
    listAdvertisers: () => Promise<AdvertiserSummary[]>
    save: (input: CampaignInput) => Promise<number>
    remove: (id: number) => Promise<void>
  }
  reports: {
    getSummary: () => Promise<ReportSummary>
    resolveIncident: (id: number) => Promise<void>
  }
  play: {
    log: (entry: PlayLogInput) => Promise<PlayLogRecord>
  }
  settings: {
    get: () => Promise<AppSettings>
    update: (input: SettingsInput) => Promise<AppSettings>
  }
}
