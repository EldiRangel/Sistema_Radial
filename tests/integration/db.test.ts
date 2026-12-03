import { describe, expect, it } from 'vitest'
import { openDb, runMigrations } from '../../src/main/db/client'
import { seed } from '../../src/main/db/seed'
import { media, settings, stations, users } from '../../src/main/db/schema'

describe('base de datos', () => {
  it('se crea desde cero y el seed se puede correr dos veces', () => {
    const db = openDb(':memory:')
    runMigrations(db)

    seed(db)
    seed(db)

    expect(db.select().from(stations).all()).toHaveLength(1)
    expect(db.select().from(users).all()).toHaveLength(1)
    expect(db.select().from(media).all()).toHaveLength(5)
    expect(db.select().from(settings).all()).toHaveLength(2)
  })

  it('no guarda rutas absolutas en storage_key', () => {
    const db = openDb(':memory:')
    runMigrations(db)
    seed(db)

    for (const m of db.select().from(media).all()) {
      expect(m.storageKey).not.toMatch(/^[A-Za-z]:|^[\\/]/)
    }
  })
})
