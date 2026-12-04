import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/constants'
import type { AppInfo, RadioFlowApi } from '../shared/types/api'
import type { LoadAudioFileResult } from '../shared/types/audio'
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
} from '../shared/types/domain'

const api: RadioFlowApi = {
  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.app.getInfo) as Promise<AppInfo>
  },
  audio: {
    loadFile: (storageKey: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.audio.loadFile, storageKey) as Promise<LoadAudioFileResult>
  },
  media: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.media.list) as Promise<MediaItem[]>,
    import: () => ipcRenderer.invoke(IPC_CHANNELS.media.import) as Promise<MediaImportResult>,
    update: (id: number, input: MediaInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.media.update, id, input) as Promise<MediaItem>,
    remove: (id: number) => ipcRenderer.invoke(IPC_CHANNELS.media.remove, id) as Promise<void>
  },
  programs: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.programs.list) as Promise<ProgramOption[]>
  },
  schedule: {
    getPublished: () =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.getPublished) as Promise<PublishedSchedule>,
    listVersions: () =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.listVersions) as Promise<ScheduleVersionSummary[]>,
    getVersion: (id: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.getVersion, id) as Promise<PublishedSchedule>,
    createVersion: (input: ScheduleVersionInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.createVersion, input) as Promise<number>,
    updateVersion: (id: number, name: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.updateVersion, id, name) as Promise<void>,
    deleteVersion: (id: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.deleteVersion, id) as Promise<void>,
    publishVersion: (id: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.publishVersion, id) as Promise<void>,
    saveBlock: (input: ScheduleBlockInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.saveBlock, input) as Promise<number>,
    deleteBlock: (id: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.deleteBlock, id) as Promise<void>,
    addItem: (input: ScheduleItemInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.addItem, input) as Promise<number>,
    removeItem: (id: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.removeItem, id) as Promise<void>,
    moveItem: (id: number, direction: MoveDirection) =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.moveItem, id, direction) as Promise<void>
  },
  campaigns: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.campaigns.list) as Promise<CampaignSummary[]>,
    listAdvertisers: () =>
      ipcRenderer.invoke(IPC_CHANNELS.campaigns.listAdvertisers) as Promise<AdvertiserSummary[]>,
    save: (input: CampaignInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.campaigns.save, input) as Promise<number>,
    remove: (id: number) => ipcRenderer.invoke(IPC_CHANNELS.campaigns.remove, id) as Promise<void>
  },
  reports: {
    getSummary: () => ipcRenderer.invoke(IPC_CHANNELS.reports.getSummary) as Promise<ReportSummary>,
    resolveIncident: (id: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.reports.resolveIncident, id) as Promise<void>
  },
  play: {
    log: (entry: PlayLogInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.play.log, entry) as Promise<PlayLogRecord>
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.settings.get) as Promise<AppSettings>,
    update: (input: SettingsInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.settings.update, input) as Promise<AppSettings>
  }
}

contextBridge.exposeInMainWorld('radioflow', api)
