export const APP_NAME = 'RadioFlow'
export const APP_ID = 'com.eldirangel.radioflow'

export const IPC_CHANNELS = {
  app: {
    getInfo: 'app:get-info'
  },
  audio: {
    loadFile: 'audio:load-file'
  }
} as const
