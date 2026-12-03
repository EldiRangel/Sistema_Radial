import { extname, isAbsolute, resolve, sep } from 'node:path'

export const AUDIO_EXTENSIONS = new Set(['.wav', '.mp3', '.ogg', '.flac', '.m4a'])

const AUDIO_MIME_TYPES: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4'
}

/**
 * Convierte una clave relativa ("jingles/welcome.wav") en una ruta absoluta
 * dentro de la carpeta de medios. Rechaza rutas absolutas y escapes con "..".
 */
export function resolveMediaPath(mediaRoot: string, storageKey: string): string {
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
  const root = resolve(mediaRoot)
  const filePath = resolve(root, ...segments)
  if (!filePath.startsWith(`${root}${sep}`)) {
    throw new Error('Ruta de archivo no permitida.')
  }
  return filePath
}

export function getAudioMimeType(filePath: string): string {
  return AUDIO_MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
}
