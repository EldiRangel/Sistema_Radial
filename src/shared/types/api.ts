import type { LoadAudioFileResult } from './audio'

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
}
