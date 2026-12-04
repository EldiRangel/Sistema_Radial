import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  dialog: { showOpenDialog: vi.fn() }
}))

import { openDb, runMigrations } from '../../src/main/db/client'
import { seed } from '../../src/main/db/seed'
import { media, stations } from '../../src/main/db/schema'
import { inferMediaType, importAudioPaths, sanitizeFileSegment } from '../../src/main/media-import'
import { resolveMediaPath } from '../../src/main/media'

function createWav(durationSeconds = 0.5): Buffer {
  const sampleRate = 8000
  const channels = 1
  const bitsPerSample = 16
  const samples = Math.round(sampleRate * durationSeconds)
  const dataSize = samples * channels * (bitsPerSample / 8)
  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(channels, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * channels * (bitsPerSample / 8), 28)
  buffer.writeUInt16LE(channels * (bitsPerSample / 8), 32)
  buffer.writeUInt16LE(bitsPerSample, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(dataSize, 40)
  return buffer
}

function createSeededDb() {
  const db = openDb(':memory:')
  runMigrations(db)
  seed(db)
  return db
}

describe('importación real de audios', () => {
  it('clasifica y sanea nombres de archivo', () => {
    expect(inferMediaType('C:/audios/Cuña Comercial.mp3')).toBe('cuna')
    expect(inferMediaType('C:/audios/Jingle Mañana.wav')).toBe('jingle')
    expect(inferMediaType('C:/audios/Promo Verano.ogg')).toBe('promo')
    expect(inferMediaType('C:/audios/Boletín Noticias.wav')).toBe('noticia')
    expect(inferMediaType('C:/audios/cancion.mp3')).toBe('cancion')
    expect(sanitizeFileSegment('  ¡Canción Nº 1!  ')).toBe('cancion-n-1')
    expect(sanitizeFileSegment('***')).toBe('audio')
  })

  it('importa WAV, evita duplicados y rechaza formatos no permitidos', async () => {
    const db = createSeededDb()
    const workDir = await mkdtemp(join(tmpdir(), 'radioflow-import-'))
    const mediaRoot = join(workDir, 'media')
    const sourceDir = join(workDir, 'origen')
    await mkdir(mediaRoot, { recursive: true })
    await mkdir(sourceDir, { recursive: true })
    const wavPath = join(sourceDir, 'Promo Especial.wav')
    const textPath = join(sourceDir, 'notas.txt')
    await writeFile(wavPath, createWav(1))
    await writeFile(textPath, 'no es audio')

    try {
      const station = db.select().from(stations).get()
      expect(station).toBeDefined()

      const result = await importAudioPaths(db, mediaRoot, [wavPath, textPath])
      expect(result.canceled).toBe(false)
      expect(result.imported).toHaveLength(1)
      expect(result.errors).toHaveLength(1)
      expect(result.errors[0]).toContain('formato no permitido')

      const imported = result.imported[0]!
      expect(imported.title).toBe('Promo Especial')
      expect(imported.type).toBe('promo')
      expect(imported.storageKey).toMatch(/^promos\/promo-especial\.wav$/)
      expect(imported.durationMs).toBeGreaterThanOrEqual(900)
      expect(imported.status).toBe('disponible')

      const copied = await readFile(resolveMediaPath(mediaRoot, imported.storageKey))
      expect(copied.length).toBeGreaterThan(44)

      const duplicate = await importAudioPaths(db, mediaRoot, [wavPath])
      expect(duplicate.imported).toHaveLength(0)
      expect(duplicate.errors[0]).toContain('ya está en la biblioteca')

      expect(db.select().from(media).all()).toHaveLength(21)
    } finally {
      await rm(workDir, { recursive: true, force: true })
    }
  })
})
