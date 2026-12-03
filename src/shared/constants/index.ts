export const APP_NAME = 'RadioFlow'
export const APP_ID = 'com.eldirangel.radioflow'

export const IPC_CHANNELS = {
  app: {
    getInfo: 'app:get-info'
  },
  audio: {
    loadFile: 'audio:load-file'
  },
  media: {
    list: 'media:list'
  },
  schedule: {
    getPublished: 'schedule:get-published'
  },
  campaigns: {
    list: 'campaigns:list'
  },
  reports: {
    getSummary: 'reports:get-summary'
  },
  play: {
    log: 'play:log'
  },
  settings: {
    get: 'settings:get'
  }
} as const
