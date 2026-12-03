import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema'

export type Db = ReturnType<typeof openDb>

// Abre la base (o la crea si no existe), activa WAL y foreign keys.
// Usar ':memory:' para pruebas.
export function openDb(path: string) {
  const sqlite = new Database(path)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  return drizzle(sqlite, { schema })
}

// Aplica las migraciones de la carpeta drizzle/ (crea las tablas si es la primera vez).
export function runMigrations(db: Db, migrationsFolder = 'drizzle') {
  migrate(db, { migrationsFolder })
}
