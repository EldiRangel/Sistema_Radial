import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema'

export type Db = BetterSQLite3Database<typeof schema>

export interface DbHandle {
  db: Db
  sqlite: Database.Database
}

// Abre la base (o la crea si no existe), activa WAL y foreign keys.
// Usar ':memory:' para pruebas.
export function openDbHandle(path: string): DbHandle {
  const sqlite = new Database(path)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('foreign_keys = ON')
  return {
    db: drizzle(sqlite, { schema }),
    sqlite
  }
}

export function openDb(path: string): Db {
  return openDbHandle(path).db
}

// Aplica las migraciones de la carpeta drizzle/ (crea las tablas si es la primera vez).
export function runMigrations(db: Db, migrationsFolder = 'drizzle') {
  migrate(db, { migrationsFolder })
}
