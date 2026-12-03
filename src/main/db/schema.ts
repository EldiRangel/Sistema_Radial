import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// Ver docs/data-model.md para la explicación de cada tabla.
// Las fechas absolutas van en epoch ms (UTC); las horas de parrilla en "HH:MM".

const now = sql`(unixepoch() * 1000)`

export const stations = sqliteTable('stations', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  timezone: text('timezone').notNull().default('America/Caracas'),
  createdAt: integer('created_at').notNull().default(now)
})

export const users = sqliteTable(
  'users',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: ['administrador', 'productor', 'operador'] }).notNull(),
    active: integer('active').notNull().default(1),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => [uniqueIndex('users_username_uq').on(t.username)]
)

export const media = sqliteTable(
  'media',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    title: text('title').notNull(),
    artist: text('artist'),
    genre: text('genre'),
    type: text('type', { enum: ['cancion', 'jingle', 'cuna', 'promo', 'noticia'] }).notNull(),
    durationMs: integer('duration_ms').notNull(),
    // Nombre relativo, ej. "jingles/welcome.wav". Nunca una ruta de Windows.
    storageKey: text('storage_key').notNull(),
    status: text('status', { enum: ['disponible', 'faltante'] })
      .notNull()
      .default('disponible'),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => [
    uniqueIndex('media_station_key_uq').on(t.stationId, t.storageKey),
    index('media_station_title_idx').on(t.stationId, t.title),
    index('media_type_idx').on(t.type)
  ]
)

export const programs = sqliteTable('programs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  stationId: integer('station_id')
    .notNull()
    .references(() => stations.id),
  name: text('name').notNull(),
  description: text('description')
})

export const scheduleVersions = sqliteTable('schedule_versions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  stationId: integer('station_id')
    .notNull()
    .references(() => stations.id),
  name: text('name').notNull(),
  status: text('status', { enum: ['borrador', 'publicada'] })
    .notNull()
    .default('borrador'),
  createdAt: integer('created_at').notNull().default(now),
  publishedAt: integer('published_at')
})

export const blocks = sqliteTable(
  'blocks',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    scheduleVersionId: integer('schedule_version_id')
      .notNull()
      .references(() => scheduleVersions.id),
    programId: integer('program_id').references(() => programs.id),
    dayOfWeek: integer('day_of_week').notNull(), // 1 = lunes ... 7 = domingo
    startTime: text('start_time').notNull(), // "HH:MM" hora local
    endTime: text('end_time').notNull()
  },
  (t) => [index('blocks_version_day_idx').on(t.scheduleVersionId, t.dayOfWeek, t.startTime)]
)

export const blockItems = sqliteTable(
  'block_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    blockId: integer('block_id')
      .notNull()
      .references(() => blocks.id),
    mediaId: integer('media_id')
      .notNull()
      .references(() => media.id),
    position: integer('position').notNull(),
    scheduledTime: text('scheduled_time') // "HH:MM", opcional
  },
  (t) => [index('block_items_block_pos_idx').on(t.blockId, t.position)]
)

export const playSessions = sqliteTable('play_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  stationId: integer('station_id')
    .notNull()
    .references(() => stations.id),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at') // vacío = la sesión no cerró bien
})

// Solo se agregan filas (append-only): nunca se edita ni se borra.
export const playLog = sqliteTable(
  'play_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    sessionId: integer('session_id')
      .notNull()
      .references(() => playSessions.id),
    mediaId: integer('media_id')
      .notNull()
      .references(() => media.id),
    blockId: integer('block_id').references(() => blocks.id),
    scheduledAt: integer('scheduled_at'),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    durationMs: integer('duration_ms'),
    status: text('status', { enum: ['completo', 'parcial', 'saltado', 'error'] }).notNull(),
    reason: text('reason'),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id)
  },
  (t) => [index('play_log_started_idx').on(t.startedAt), index('play_log_media_idx').on(t.mediaId)]
)

export const settings = sqliteTable(
  'settings',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    key: text('key').notNull(),
    value: text('value').notNull()
  },
  (t) => [uniqueIndex('settings_station_key_uq').on(t.stationId, t.key)]
)
