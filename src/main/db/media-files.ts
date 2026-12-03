import { createHash } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { eq } from 'drizzle-orm'
import { resolveMediaPath } from '../media'
import type { Db } from './client'
import { DEMO_MEDIA } from './demo-data'
import { media } from './schema'

const SAMPLE_RATE = 16_000
const TWO_PI = Math.PI * 2

function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Genera un WAV PCM mono de 16 bits con un acorde suave, suficiente para la demo. */
function buildDemoWav(durationMs: number, seed: number): Buffer {
  const totalSamples = Math.max(1, Math.round((durationMs / 1000) * SAMPLE_RATE))
  const dataSize = totalSamples * 2
  const buffer = Buffer.alloc(44 + dataSize)

  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii')
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(SAMPLE_RATE, 24)
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36, 'ascii')
  buffer.writeUInt32LE(dataSize, 40)

  const base = 174.61 * Math.pow(2, (seed % 12) / 12)
  const progression = [0, 5, 7, 3, 8, 5, 7, 0]
  const fadeSamples = Math.round(0.3 * SAMPLE_RATE)

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / SAMPLE_RATE
    const root = base * Math.pow(2, progression[Math.floor(t / 3) % progression.length] / 12)
    const fade = Math.min(1, i / fadeSamples, (totalSamples - i) / fadeSamples)
    const pulse = 0.65 + 0.35 * Math.sin(TWO_PI * 2 * t)
    const wave =
      Math.sin(TWO_PI * root * t) +
      0.55 * Math.sin(TWO_PI * root * 1.25 * t) +
      0.35 * Math.sin(TWO_PI * root * 1.5 * t)
    const sample = Math.max(-1, Math.min(1, wave * 0.18 * pulse * fade))
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2)
  }

  return buffer
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    const info = await stat(filePath)
    return info.isFile() && info.size > 44
  } catch {
    return false
  }
}

/**
 * Crea los WAV de demostración que falten y sincroniza estado + hash de todos
 * los medios con lo que realmente existe en disco.
 */
export async function ensureMediaFiles(db: Db, mediaRoot: string): Promise<void> {
  await mkdir(mediaRoot, { recursive: true })

  const demoByKey = new Map(DEMO_MEDIA.map((item) => [item.storageKey, item]))
  const rows = db.select().from(media).all()

  for (const row of rows) {
    const demo = demoByKey.get(row.storageKey)
    if (!demo || demo.status === 'faltante') {
      continue
    }
    try {
      const filePath = resolveMediaPath(mediaRoot, row.storageKey)
      if (await fileExists(filePath)) {
        continue
      }
      await mkdir(dirname(filePath), { recursive: true })
      await writeFile(filePath, buildDemoWav(demo.durationMs, hashString(row.storageKey)))
    } catch {
      // Una clave inválida se refleja como archivo faltante al sincronizar.
    }
  }

  for (const row of rows) {
    try {
      const filePath = resolveMediaPath(mediaRoot, row.storageKey)
      if (!(await fileExists(filePath))) {
        if (row.status !== 'faltante' || row.fileHash !== null) {
          db.update(media)
            .set({ status: 'faltante', fileHash: null })
            .where(eq(media.id, row.id))
            .run()
        }
        continue
      }

      const contents = await readFile(filePath)
      const fileHash = createHash('sha256').update(contents).digest('hex')
      if (row.status !== 'disponible' || row.fileHash !== fileHash) {
        db.update(media).set({ status: 'disponible', fileHash }).where(eq(media.id, row.id)).run()
      }
    } catch {
      if (row.status !== 'faltante') {
        db.update(media)
          .set({ status: 'faltante', fileHash: null })
          .where(eq(media.id, row.id))
          .run()
      }
    }
  }
}
