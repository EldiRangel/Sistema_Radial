import { app, BrowserWindow, ipcMain, Menu, shell } from 'electron'
import { readFile } from 'node:fs/promises'
import { basename, extname, isAbsolute, join, resolve, sep } from 'node:path'
import { APP_ID, APP_NAME, IPC_CHANNELS } from '../shared/constants'
import type { AppInfo } from '../shared/types/api'
import type { LoadAudioFileResult } from '../shared/types/audio'

let mainWindow: BrowserWindow | null = null

const AUDIO_EXTENSIONS = new Set(['.wav', '.mp3', '.ogg', '.flac', '.m4a'])

const AUDIO_MIME_TYPES: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4'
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

function resolveMediaPath(storageKey: string): string {
  const key = storageKey.trim().replace(/\\/g, '/')
  if (!key || isAbsolute(key) || /^[a-zA-Z]:/.test(key)) {
    throw new Error('Clave de archivo no válida.')
  }
  const segments = key.split('/').filter(Boolean)
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    throw new Error('Ruta de archivo no permitida.')
  }
  const extension = extname(key).toLowerCase()
  if (!AUDIO_EXTENSIONS.has(extension)) {
    throw new Error('Formato de audio no permitido.')
  }
  const mediaRoot = resolve(app.getPath('userData'), 'media')
  const filePath = resolve(mediaRoot, ...segments)
  if (!filePath.startsWith(`${mediaRoot}${sep}`)) {
    throw new Error('Ruta de archivo no permitida.')
  }
  return filePath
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
      const filePath = resolveMediaPath(storageKey)
      const file = await readFile(filePath)
      return {
        data: new Uint8Array(file.buffer, file.byteOffset, file.byteLength),
        mimeType: AUDIO_MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
        fileName: basename(filePath)
      }
    }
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

  void app.whenReady().then(() => {
    app.setName(APP_NAME)
    app.setAppUserModelId(APP_ID)
    Menu.setApplicationMenu(null)

    registerIpcHandlers()
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      }
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
