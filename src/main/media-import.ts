import { createHash } from 'node:crypto'
import { access, copyFile, mkdir, readFile, unlink } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { dialog } from 'electron'
import type { BrowserWindow } from 'electron'
import { and, eq } from 'drizzle-orm'
import type { MediaImportResult, MediaType } from '../shared/types/domain'
import { AUDIO_EXTENSIONS } from './media'
import { createMediaRecord } from './db/mutations'
import type { Db } from './db/client'
import { media, stations } from './db/schema'

const TYPE_FOLDERS: Record<MediaType, string> = {
  cancion: 'musica',
  jingle: 'jingles',
  cuna: 'cunas',
  promo: 'promos',
  noticia: 'noticias'
}

export function inferMediaType(filePath: string): MediaType {
  const name = basename(filePath).toLowerCase()
  if (name.includes('cuna') || name.includes('comercial')) {
    return 'cuna'
  }
  if (name.includes('jingle')) {
    return 'jingle'
  }
  if (name.includes('promo')) {
    return 'promo'
  }
  if (name.includes('noticia') || name.includes('boletin')) {
    return 'noticia'
  }
  return 'cancion'
}

export function sanitizeFileSegment(value: string): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const cleaned = normalized
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
  return (cleaned || 'audio').slice(0, 80)
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

async function uniqueStorageKey(
  db: Db,
  mediaRoot: string,
  stationId: number,
  folder: string,
  base: string,
  extension: string
): Promise<string> {
  for (let attempt = 1; attempt < 1000; attempt += 1) {
    const suffix = attempt === 1 ? '' : `-${attempt}`
    const key = `${folder}/${base}${suffix}${extension}`
    const inDb = db
      .select({ id: media.id })
      .from(media)
      .where(and(eq(media.stationId, stationId), eq(media.storageKey, key)))
      .get()
    if (!inDb && !(await exists(join(mediaRoot, ...key.split('/'))))) {
      return key
    }
  }
  throw new Error('No se pudo generar un nombre de archivo único.')
}

async function readMetadata(filePath: string): Promise<{
  durationMs: number
  title: string | null
  artist: string | null
  genre: string | null
}> {
  const { parseFile } = await import('music-metadata')
  const metadata = await parseFile(filePath, { duration: true, skipCovers: true })
  const duration = metadata.format.duration
  if (!duration || !Number.isFinite(duration) || duration <= 0) {
    throw new Error('No se pudo leer la duración del audio.')
  }
  return {
    durationMs: Math.round(duration * 1000),
    title: metadata.common.title?.trim() || null,
    artist: metadata.common.artist?.trim() || null,
    genre: metadata.common.genres?.[0]?.trim() || null
  }
}

export async function importAudioPaths(
  db: Db,
  mediaRoot: string,
  paths: readonly string[]
): Promise<MediaImportResult> {
  const station = db.select({ id: stations.id }).from(stations).get()
  if (!station) {
    throw new Error('No hay una emisora configurada.')
  }
  await mkdir(mediaRoot, { recursive: true })

  const imported: MediaImportResult['imported'] = []
  const errors: string[] = []

  for (const sourcePath of paths) {
    const originalName = basename(sourcePath)
    const extension = extname(sourcePath).toLowerCase()
    if (!AUDIO_EXTENSIONS.has(extension)) {
      errors.push(`${originalName}: formato no permitido.`)
      continue
    }

    let destinationPath: string | null = null
    try {
      const contents = await readFile(sourcePath)
      if (contents.length <= 44) {
        throw new Error('El archivo está vacío o no es válido.')
      }
      const fileHash = createHash('sha256').update(contents).digest('hex')
      const duplicate = db
        .select({ id: media.id, title: media.title })
        .from(media)
        .where(and(eq(media.stationId, station.id), eq(media.fileHash, fileHash)))
        .get()
      if (duplicate) {
        errors.push(`${originalName}: ya está en la biblioteca como "${duplicate.title}".`)
        continue
      }

      const metadata = await readMetadata(sourcePath)
      const type = inferMediaType(sourcePath)
      const title = metadata.title ?? basename(originalName, extension)
      const storageKey = await uniqueStorageKey(
        db,
        mediaRoot,
        station.id,
        TYPE_FOLDERS[type],
        sanitizeFileSegment(title),
        extension
      )
      destinationPath = join(mediaRoot, ...storageKey.split('/'))
      await mkdir(dirname(destinationPath), { recursive: true })
      await copyFile(sourcePath, destinationPath)

      const item = createMediaRecord(db, {
        stationId: station.id,
        title,
        artist: metadata.artist,
        genre: metadata.genre,
        type,
        durationMs: metadata.durationMs,
        storageKey,
        fileHash
      })
      imported.push(item)
    } catch (error) {
      if (destinationPath) {
        await unlink(destinationPath).catch(() => {})
      }
      errors.push(
        `${originalName}: ${error instanceof Error ? error.message : 'error desconocido'}`
      )
    }
  }

  return { canceled: false, imported, errors }
}

export async function importAudioWithDialog(
  db: Db,
  mediaRoot: string,
  window: BrowserWindow | null
): Promise<MediaImportResult> {
  const result = window
    ? await dialog.showOpenDialog(window, {
        title: 'Importar audios',
        properties: ['openFile', 'multiSelections'],
        filters: [
          {
            name: 'Audio',
            extensions: ['wav', 'mp3', 'ogg', 'flac', 'm4a']
          }
        ]
      })
    : await dialog.showOpenDialog({
        title: 'Importar audios',
        properties: ['openFile', 'multiSelections'],
        filters: [
          {
            name: 'Audio',
            extensions: ['wav', 'mp3', 'ogg', 'flac', 'm4a']
          }
        ]
      })

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true, imported: [], errors: [] }
  }
  return importAudioPaths(db, mediaRoot, result.filePaths)
}
