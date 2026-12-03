import { randomBytes, scryptSync } from 'node:crypto'
import type { Db } from './client'
import { media, programs, settings, stations, users } from './schema'

// Datos mínimos para que la app arranque. Se puede correr varias veces sin duplicar
// (onConflictDoNothing sobre los índices únicos y revisión de la emisora).

const AUDIOS = [
  {
    title: 'Apertura Mañana RadioFlow',
    artist: 'Producción',
    genre: 'Institucional',
    type: 'jingle',
    durationMs: 12_000,
    storageKey: 'jingles/apertura-manana.wav'
  },
  {
    title: 'Café con Noticias - Entrada',
    artist: 'Equipo Noticias',
    genre: 'Noticiero',
    type: 'jingle',
    durationMs: 8_000,
    storageKey: 'jingles/cafe-noticias.wav'
  },
  {
    title: 'Promo Supermercado Central',
    artist: 'Comercial',
    genre: 'Publicidad',
    type: 'cuna',
    durationMs: 30_000,
    storageKey: 'cunas/supermercado-central.wav'
  },
  {
    title: 'Luz de Ciudad',
    artist: 'Banda Horizonte',
    genre: 'Pop',
    type: 'cancion',
    durationMs: 222_000,
    storageKey: 'musica/luz-de-ciudad.wav'
  },
  {
    title: 'Promo Fin de Semana',
    artist: 'Producción',
    genre: 'Promoción',
    type: 'promo',
    durationMs: 20_000,
    storageKey: 'promos/fin-de-semana.wav'
  }
] as const

function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`
}

export function seed(db: Db) {
  db.transaction((tx) => {
    let station = tx.select().from(stations).get()
    if (!station) {
      station = tx.insert(stations).values({ name: 'RadioFlow FM' }).returning().get()
    }
    const stationId = station.id

    tx.insert(users)
      .values({
        stationId,
        username: 'operador',
        passwordHash: hashPassword('operador123'), // solo para pruebas
        role: 'operador'
      })
      .onConflictDoNothing()
      .run()

    tx.insert(media)
      .values(AUDIOS.map((a) => ({ ...a, stationId })))
      .onConflictDoNothing()
      .run()

    tx.insert(settings)
      .values([
        { stationId, key: 'crossfade_ms', value: '3000' },
        { stationId, key: 'timezone', value: station.timezone }
      ])
      .onConflictDoNothing()
      .run()

    if (!tx.select().from(programs).get()) {
      tx.insert(programs)
        .values([
          { stationId, name: 'Amanecer RadioFlow', description: 'Música y noticias de la mañana' },
          { stationId, name: 'Café con Noticias' }
        ])
        .run()
    }
  })
}
