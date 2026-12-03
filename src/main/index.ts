import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { APP_ID, APP_NAME, IPC_CHANNELS } from '../shared/constants'
import type { AppInfo } from '../shared/types/api'
import type { LoadAudioFileResult } from '../shared/types/audio'
import type { PlayLogInput, PlayStatus } from '../shared/types/domain'
import { closeDatabase, getDatabase, initDatabase } from './db/init'
import {
  createPlayLog,
  getAppSettings,
  getPublishedSchedule,
  getReportSummary,
  listCampaigns,
  listMedia
} from './db/queries'
import { getAudioMimeType, resolveMediaPath } from './media'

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
  ipcMain.handle(IPC_CHANNELS.schedule.getPublished, () => getPublishedSchedule(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.campaigns.list, () => listCampaigns(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.reports.getSummary, () => getReportSummary(getDatabase().db))
  ipcMain.handle(IPC_CHANNELS.settings.get, () => getAppSettings(getDatabase().db))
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
