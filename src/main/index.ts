import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { readFile, unlink } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { APP_ID, APP_NAME, IPC_CHANNELS } from '../shared/constants'
import type { AppInfo } from '../shared/types/api'
import type { LoadAudioFileResult } from '../shared/types/audio'
import type { PlayLogInput, PlayStatus } from '../shared/types/domain'
import { closeDatabase, getDatabase, initDatabase } from './db/init'
import {
  addScheduleItem,
  createScheduleVersion,
  deleteCampaign,
  deleteMedia,
  deleteScheduleBlock,
  deleteScheduleVersion,
  moveScheduleItem,
  publishScheduleVersion,
  removeScheduleItem,
  resolveIncident,
  saveCampaign,
  saveScheduleBlock,
  updateMedia,
  updateScheduleVersion,
  updateSettings
} from './db/mutations'
import {
  createPlayLog,
  getAppSettings,
  getPublishedSchedule,
  getReportSummary,
  getScheduleVersion,
  listAdvertisers,
  listCampaigns,
  listMedia,
  listPrograms,
  listScheduleVersions
} from './db/queries'
import { getAudioMimeType, resolveMediaPath } from './media'
import { importAudioWithDialog } from './media-import'
import {
  parseCampaignInput,
  parseId,
  parseMediaInput,
  parseMoveDirection,
  parseScheduleBlockInput,
  parseScheduleItemInput,
  parseScheduleVersionInput,
  parseSettingsInput
} from './validation'

let mainWindow: BrowserWindow | null = null

// Permite aislar los datos de las pruebas E2E sin tocar el perfil real.
if (process.env.RADIOFLOW_USER_DATA) {
  app.setPath('userData', process.env.RADIOFLOW_USER_DATA)
}

const PLAY_STATUSES: readonly PlayStatus[] = ['completo', 'parcial', 'saltado', 'error']

function writeStartupError(error: unknown): void {
  try {
    const userData = app.getPath('userData')
    mkdirSync(userData, { recursive: true })
    const message =
      error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)
    writeFileSync(join(userData, 'startup-error.log'), `${new Date().toISOString()}\n${message}\n`)
  } catch {
    // Si tampoco se puede escribir el log, solo queda el diálogo.
  }
}

function openExternalUrl(url: string): void {
  try {
    const { protocol } = new URL(url)
    if (protocol === 'http:' || protocol === 'https:') {
      void shell.openExternal(url)
    }
  } catch {
    // URLs mal formadas se ignoran.
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: APP_NAME,
    backgroundColor: '#080a0f',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalUrl(url)
    return { action: 'deny' }
  })

  if (!app.isPackaged) {
    mainWindow.webContents.on('before-input-event', (_event, input) => {
      if (input.type === 'keyDown' && input.key === 'F12') {
        mainWindow?.webContents.toggleDevTools()
      }
    })
  }

  const rendererUrl = process.env['ELECTRON_RENDERER_URL']

  if (rendererUrl) {
    void mainWindow.loadURL(rendererUrl)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

function parsePlayLogInput(value: unknown): PlayLogInput {
  if (!value || typeof value !== 'object') {
    throw new Error('Registro de emisión no válido.')
  }

  const input = value as Record<string, unknown>
  const mediaId = Number(input.mediaId)
  const startedAt = Number(input.startedAt)
  const status = input.status

  if (!Number.isInteger(mediaId) || mediaId <= 0) {
    throw new Error('Medio no válido.')
  }
  if (!Number.isFinite(startedAt) || startedAt <= 0) {
    throw new Error('Fecha de inicio no válida.')
  }
  if (typeof status !== 'string' || !PLAY_STATUSES.includes(status as PlayStatus)) {
    throw new Error('Estado de emisión no válido.')
  }

  const optionalNumber = (key: string): number | null => {
    const raw = input[key]
    if (raw === undefined || raw === null || raw === '') {
      return null
    }
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) {
      throw new Error(`Campo ${key} no válido.`)
    }
    return parsed
  }

  return {
    mediaId,
    blockId: optionalNumber('blockId'),
    scheduledAt: optionalNumber('scheduledAt'),
    startedAt,
    endedAt: optionalNumber('endedAt'),
    durationMs: optionalNumber('durationMs'),
    status: status as PlayStatus,
    reason: typeof input.reason === 'string' ? input.reason.slice(0, 500) : null
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.app.getInfo, (): AppInfo => {
    return {
      version: app.getVersion(),
      platform: process.platform,
      isPackaged: app.isPackaged
    }
  })

  ipcMain.handle(
    IPC_CHANNELS.audio.loadFile,
    async (_event, storageKey: unknown): Promise<LoadAudioFileResult> => {
      if (typeof storageKey !== 'string') {
        throw new Error('Clave de archivo no válida.')
      }
      const filePath = resolveMediaPath(getDatabase().mediaRoot, storageKey)
      const file = await readFile(filePath)
      return {
        data: new Uint8Array(file.buffer, file.byteOffset, file.byteLength),
        mimeType: getAudioMimeType(filePath),
        fileName: basename(filePath)
      }
    }
  )

  ipcMain.handle(IPC_CHANNELS.media.list, () => listMedia(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.media.import, () => {
    const context = getDatabase()
    return importAudioWithDialog(context.db, context.mediaRoot, mainWindow)
  })
  ipcMain.handle(IPC_CHANNELS.media.update, (_event, id: unknown, input: unknown) => {
    return updateMedia(getDatabase().db, parseId(id, 'El audio'), parseMediaInput(input))
  })
  ipcMain.handle(IPC_CHANNELS.media.remove, async (_event, id: unknown) => {
    const context = getDatabase()
    const { storageKey } = deleteMedia(context.db, parseId(id, 'El audio'))
    try {
      await unlink(resolveMediaPath(context.mediaRoot, storageKey))
    } catch {
      // Si el archivo ya no está, la fila igual quedó eliminada.
    }
  })

  ipcMain.handle(IPC_CHANNELS.programs.list, () => listPrograms(getDatabase().db))

  ipcMain.handle(IPC_CHANNELS.schedule.getPublished, () => getPublishedSchedule(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.schedule.listVersions, () => listScheduleVersions(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.schedule.getVersion, (_event, id: unknown) =>
    getScheduleVersion(getDatabase().db, parseId(id, 'La parrilla'))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.createVersion, (_event, input: unknown) =>
    createScheduleVersion(getDatabase().db, parseScheduleVersionInput(input))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.updateVersion, (_event, id: unknown, name: unknown) => {
    const versionId = parseId(id, 'La parrilla')
    if (typeof name !== 'string' || !name.trim()) {
      throw new Error('El nombre de la parrilla no es válido.')
    }
    updateScheduleVersion(getDatabase().db, versionId, name.trim().slice(0, 120))
  })
  ipcMain.handle(IPC_CHANNELS.schedule.deleteVersion, (_event, id: unknown) =>
    deleteScheduleVersion(getDatabase().db, parseId(id, 'La parrilla'))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.publishVersion, (_event, id: unknown) =>
    publishScheduleVersion(getDatabase().db, parseId(id, 'La parrilla'))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.saveBlock, (_event, input: unknown) =>
    saveScheduleBlock(getDatabase().db, parseScheduleBlockInput(input))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.deleteBlock, (_event, id: unknown) =>
    deleteScheduleBlock(getDatabase().db, parseId(id, 'El bloque'))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.addItem, (_event, input: unknown) =>
    addScheduleItem(getDatabase().db, parseScheduleItemInput(input))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.removeItem, (_event, id: unknown) =>
    removeScheduleItem(getDatabase().db, parseId(id, 'El elemento'))
  )
  ipcMain.handle(IPC_CHANNELS.schedule.moveItem, (_event, id: unknown, direction: unknown) =>
    moveScheduleItem(getDatabase().db, parseId(id, 'El elemento'), parseMoveDirection(direction))
  )

  ipcMain.handle(IPC_CHANNELS.campaigns.list, () => listCampaigns(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.campaigns.listAdvertisers, () => listAdvertisers(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.campaigns.save, (_event, input: unknown) =>
    saveCampaign(getDatabase().db, parseCampaignInput(input))
  )
  ipcMain.handle(IPC_CHANNELS.campaigns.remove, (_event, id: unknown) =>
    deleteCampaign(getDatabase().db, parseId(id, 'La campaña'))
  )

  ipcMain.handle(IPC_CHANNELS.reports.getSummary, () => getReportSummary(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.reports.resolveIncident, (_event, id: unknown) =>
    resolveIncident(getDatabase().db, parseId(id, 'La incidencia'))
  )

  ipcMain.handle(IPC_CHANNELS.settings.get, () => getAppSettings(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.settings.update, (_event, input: unknown) =>
    updateSettings(getDatabase().db, parseSettingsInput(input))
  )
  ipcMain.handle(IPC_CHANNELS.play.log, (_event, input: unknown) =>
    createPlayLog(getDatabase().db, parsePlayLogInput(input))
  )
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) {
      return
    }

    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    }

    mainWindow.focus()
  })

  void app
    .whenReady()
    .then(async () => {
      app.setName(APP_NAME)
      app.setAppUserModelId(APP_ID)
      Menu.setApplicationMenu(null)

      session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
        callback(permission === 'media' && webContents === mainWindow?.webContents)
      })
      session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
        return permission === 'media' && webContents === mainWindow?.webContents
      })

      await initDatabase()
      registerIpcHandlers()
      createWindow()

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          createWindow()
        }
      })
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error)
      writeStartupError(error)
      dialog.showErrorBox('No se pudo iniciar RadioFlow', message)
      app.quit()
    })
}

app.on('will-quit', () => {
  closeDatabase()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
