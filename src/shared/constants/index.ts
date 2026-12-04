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
    list: 'media:list',
    import: 'media:import',
    update: 'media:update',
    remove: 'media:remove'
  },
  programs: {
    list: 'programs:list'
  },
  schedule: {
    getPublished: 'schedule:get-published',
    listVersions: 'schedule:list-versions',
    getVersion: 'schedule:get-version',
    createVersion: 'schedule:create-version',
    updateVersion: 'schedule:update-version',
    deleteVersion: 'schedule:delete-version',
    publishVersion: 'schedule:publish-version',
    saveBlock: 'schedule:save-block',
    deleteBlock: 'schedule:delete-block',
    addItem: 'schedule:add-item',
    removeItem: 'schedule:remove-item',
    moveItem: 'schedule:move-item'
  },
  campaigns: {
    list: 'campaigns:list',
    listAdvertisers: 'campaigns:list-advertisers',
    save: 'campaigns:save',
    remove: 'campaigns:remove'
  },
  reports: {
    getSummary: 'reports:get-summary',
    resolveIncident: 'reports:resolve-incident'
  },
  play: {
    log: 'play:log'
  },
  settings: {
    get: 'settings:get',
    update: 'settings:update'
  }
} as const
