import { access, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import type { Db, DbHandle } from './client'
import { openDbHandle, runMigrations } from './client'
import { ensureMediaFiles } from './media-files'
import { seed } from './seed'

export interface DatabaseContext {
  db: Db
  sqlite: DbHandle['sqlite']
  dbPath: string
  mediaRoot: string
}

let context: DatabaseContext | null = null

async function resolveMigrationsFolder(): Promise<string> {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'drizzle')]
    : [join(app.getAppPath(), 'drizzle'), join(process.cwd(), 'drizzle')]

  for (const candidate of candidates) {
    try {
      await access(join(candidate, 'meta', '_journal.json'))
      return candidate
    } catch {
      // Prueba la siguiente ubicación.
    }
  }
  throw new Error('No se encontró la carpeta de migraciones de la base de datos.')
}

export async function initDatabase(): Promise<DatabaseContext> {
  if (context) {
    return context
  }

  const userData = app.getPath('userData')
  const dbPath = join(userData, 'radioflow.db')
  const mediaRoot = join(userData, 'media')
  const migrationsFolder = await resolveMigrationsFolder()

  await mkdir(userData, { recursive: true })
  const handle = openDbHandle(dbPath)

  try {
    runMigrations(handle.db, migrationsFolder)
    seed(handle.db)
    await ensureMediaFiles(handle.db, mediaRoot)
  } catch (error) {
    handle.sqlite.close()
    throw error
  }

  context = {
    db: handle.db,
    sqlite: handle.sqlite,
    dbPath,
    mediaRoot
  }
  return context
}

export function getDatabase(): DatabaseContext {
  if (!context) {
    throw new Error('La base de datos todavía no está inicializada.')
  }
  return context
}

export function closeDatabase(): void {
  context?.sqlite.close()
  context = null
}
