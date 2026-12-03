import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/constants'
import type { AppInfo, RadioFlowApi } from '../shared/types/api'
import type { LoadAudioFileResult } from '../shared/types/audio'
import type {
  AppSettings,
  CampaignSummary,
  MediaItem,
  PlayLogInput,
  PlayLogRecord,
  PublishedSchedule,
  ReportSummary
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
    list: () => ipcRenderer.invoke(IPC_CHANNELS.media.list) as Promise<MediaItem[]>
  },
  schedule: {
    getPublished: () =>
      ipcRenderer.invoke(IPC_CHANNELS.schedule.getPublished) as Promise<PublishedSchedule>
  },
  campaigns: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.campaigns.list) as Promise<CampaignSummary[]>
  },
  reports: {
    getSummary: () => ipcRenderer.invoke(IPC_CHANNELS.reports.getSummary) as Promise<ReportSummary>
  },
  play: {
    log: (entry: PlayLogInput) =>
      ipcRenderer.invoke(IPC_CHANNELS.play.log, entry) as Promise<PlayLogRecord>
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.settings.get) as Promise<AppSettings>
  }
}

contextBridge.exposeInMainWorld('radioflow', api)
