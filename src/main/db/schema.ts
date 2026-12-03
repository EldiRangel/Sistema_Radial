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
    // Puntos de entrada/salida y fades por elemento (0 = sin corte / sin fade).
    cueInMs: integer('cue_in_ms').notNull().default(0),
    cueOutMs: integer('cue_out_ms').notNull().default(0),
    fadeInMs: integer('fade_in_ms').notNull().default(0),
    fadeOutMs: integer('fade_out_ms').notNull().default(0),
    // SHA-256 del archivo para detectar duplicados (RF-06).
    fileHash: text('file_hash'),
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
    index('media_type_idx').on(t.type),
    index('media_station_hash_idx').on(t.stationId, t.fileHash)
  ]
)

export const programs = sqliteTable(
  'programs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    name: text('name').notNull(),
    description: text('description')
  },
  (t) => [uniqueIndex('programs_station_name_uq').on(t.stationId, t.name)]
)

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
  (t) => [
    index('block_items_block_pos_idx').on(t.blockId, t.position),
    uniqueIndex('block_items_block_pos_uq').on(t.blockId, t.position)
  ]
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

// ---------- Comercial (RF-11, RF-12, RF-13, RF-23) ----------

export const advertisers = sqliteTable(
  'advertisers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    name: text('name').notNull(),
    contact: text('contact'),
    active: integer('active').notNull().default(1),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => [uniqueIndex('advertisers_station_name_uq').on(t.stationId, t.name)]
)

export const campaigns = sqliteTable(
  'campaigns',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    advertiserId: integer('advertiser_id')
      .notNull()
      .references(() => advertisers.id),
    name: text('name').notNull(),
    startDate: integer('start_date').notNull(),
    endDate: integer('end_date').notNull(),
    priority: integer('priority').notNull().default(0),
    active: integer('active').notNull().default(1),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => [
    uniqueIndex('campaigns_station_name_uq').on(t.stationId, t.name),
    index('campaigns_station_dates_idx').on(t.stationId, t.startDate, t.endDate)
  ]
)

export const campaignMedia = sqliteTable(
  'campaign_media',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id),
    mediaId: integer('media_id')
      .notNull()
      .references(() => media.id)
  },
  (t) => [uniqueIndex('campaign_media_uq').on(t.campaignId, t.mediaId)]
)

export const adRules = sqliteTable(
  'ad_rules',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    campaignId: integer('campaign_id')
      .notNull()
      .references(() => campaigns.id),
    // Días ISO separados por coma: "1,2,3,4,5" (1 = lunes).
    daysOfWeek: text('days_of_week').notNull().default('1,2,3,4,5,6,7'),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    // 0 = sin límite.
    maxPerHour: integer('max_per_hour').notNull().default(0),
    maxPerDay: integer('max_per_day').notNull().default(0),
    minSeparationMinutes: integer('min_separation_minutes').notNull().default(0)
  },
  (t) => [index('ad_rules_campaign_idx').on(t.campaignId)]
)

// ---------- Incidencias y auditoría (RF-25) ----------

export const incidents = sqliteTable(
  'incidents',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    sessionId: integer('session_id').references(() => playSessions.id),
    mediaId: integer('media_id').references(() => media.id),
    severity: text('severity', { enum: ['leve', 'media', 'grave'] })
      .notNull()
      .default('leve'),
    message: text('message').notNull(),
    createdAt: integer('created_at').notNull().default(now),
    resolvedAt: integer('resolved_at')
  },
  (t) => [index('incidents_station_created_idx').on(t.stationId, t.createdAt)]
)

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stationId: integer('station_id')
      .notNull()
      .references(() => stations.id),
    userId: integer('user_id').references(() => users.id),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: integer('entity_id'),
    details: text('details'),
    createdAt: integer('created_at').notNull().default(now)
  },
  (t) => [index('audit_log_station_created_idx').on(t.stationId, t.createdAt)]
)
