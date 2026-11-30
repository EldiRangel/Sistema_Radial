import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/constants'
import type { AppInfo, RadioFlowApi } from '../shared/types/api'
import type { LoadAudioFileResult } from '../shared/types/audio'

const api: RadioFlowApi = {
  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.app.getInfo) as Promise<AppInfo>
  },
  audio: {
    loadFile: (storageKey: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.audio.loadFile, storageKey) as Promise<LoadAudioFileResult>
  }
}

contextBridge.exposeInMainWorld('radioflow', api)
