import type {
  AdRuleSummary,
  CampaignInput,
  MediaInput,
  MediaType,
  MoveDirection,
  ScheduleBlockInput,
  ScheduleItemInput,
  ScheduleVersionInput,
  SettingsInput
} from '../shared/types/domain'

const MEDIA_TYPES: readonly MediaType[] = ['cancion', 'jingle', 'cuna', 'promo', 'noticia']
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const DAYS_PATTERN = /^[1-7](,[1-7])*$/

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Los datos enviados no son válidos.')
  }
  return value as Record<string, unknown>
}

function text(value: unknown, field: string, maxLength = 200): string {
  if (typeof value !== 'string') {
    throw new Error(`${field} no es válido.`)
  }
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > maxLength) {
    throw new Error(`${field} debe tener entre 1 y ${maxLength} caracteres.`)
  }
  return trimmed
}

function optionalText(value: unknown, field: string, maxLength = 200): string | null {
  if (value === undefined || value === null || value === '') {
    return null
  }
  if (typeof value !== 'string') {
    throw new Error(`${field} no es válido.`)
  }
  const trimmed = value.trim()
  if (trimmed.length > maxLength) {
    throw new Error(`${field} no puede superar ${maxLength} caracteres.`)
  }
  return trimmed || null
}

function integer(value: unknown, field: string, min: number, max: number): number {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${field} debe ser un entero entre ${min} y ${max}.`)
  }
  return parsed
}

function number(value: unknown, field: string, min: number, max: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new Error(`${field} debe estar entre ${min} y ${max}.`)
  }
  return parsed
}

function boolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw new Error(`${field} no es válido.`)
  }
  return value
}

function time(value: unknown, field: string): string {
  if (typeof value !== 'string' || !TIME_PATTERN.test(value)) {
    throw new Error(`${field} debe tener formato HH:MM.`)
  }
  return value
}

function epochMs(value: unknown, field: string): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${field} no es una fecha válida.`)
  }
  return Math.round(parsed)
}

export function parseId(value: unknown, field = 'ID'): number {
  return integer(value, field, 1, Number.MAX_SAFE_INTEGER)
}

function optionalId(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined
  }
  return parseId(value, field)
}

function nullableId(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === '') {
    return null
  }
  return parseId(value, field)
}

export function parseMediaInput(value: unknown): MediaInput {
  const input = record(value)
  if (typeof input.type !== 'string' || !MEDIA_TYPES.includes(input.type as MediaType)) {
    throw new Error('El tipo de audio no es válido.')
  }
  return {
    title: text(input.title, 'El título'),
    artist: optionalText(input.artist, 'El artista'),
    genre: optionalText(input.genre, 'El género'),
    type: input.type as MediaType,
    cueInMs: integer(input.cueInMs ?? 0, 'El punto de entrada', 0, 86_400_000),
    cueOutMs: integer(input.cueOutMs ?? 0, 'El punto de salida', 0, 86_400_000),
    fadeInMs: integer(input.fadeInMs ?? 0, 'El fade de entrada', 0, 60_000),
    fadeOutMs: integer(input.fadeOutMs ?? 0, 'El fade de salida', 0, 60_000)
  }
}

export function parseScheduleVersionInput(value: unknown): ScheduleVersionInput {
  const input = record(value)
  return {
    name: text(input.name, 'El nombre de la parrilla', 120),
    copyFromVersionId: optionalId(input.copyFromVersionId, 'La versión de origen') ?? null
  }
}

export function parseScheduleBlockInput(value: unknown): ScheduleBlockInput {
  const input = record(value)
  const startTime = time(input.startTime, 'La hora de inicio')
  const endTime = time(input.endTime, 'La hora de fin')
  if (startTime >= endTime) {
    throw new Error('La hora de fin debe ser posterior a la de inicio.')
  }
  return {
    id: optionalId(input.id, 'El bloque'),
    versionId: parseId(input.versionId, 'La versión'),
    programId: nullableId(input.programId, 'El programa'),
    dayOfWeek: integer(input.dayOfWeek, 'El día', 1, 7),
    startTime,
    endTime
  }
}

export function parseScheduleItemInput(value: unknown): ScheduleItemInput {
  const input = record(value)
  return {
    blockId: parseId(input.blockId, 'El bloque'),
    mediaId: parseId(input.mediaId, 'El audio')
  }
}

export function parseMoveDirection(value: unknown): MoveDirection {
  if (value !== 'up' && value !== 'down') {
    throw new Error('La dirección de movimiento no es válida.')
  }
  return value
}

export function parseCampaignInput(value: unknown): CampaignInput {
  const input = record(value)
  const ruleInput = record(input.rule)
  const startDate = epochMs(input.startDate, 'La fecha de inicio')
  const endDate = epochMs(input.endDate, 'La fecha de fin')
  if (startDate >= endDate) {
    throw new Error('La fecha de fin debe ser posterior a la de inicio.')
  }

  const daysOfWeek = text(ruleInput.daysOfWeek, 'Los días de pauta', 30)
  if (!DAYS_PATTERN.test(daysOfWeek)) {
    throw new Error('Los días de pauta no son válidos.')
  }

  const mediaIds = Array.isArray(input.mediaIds)
    ? [...new Set(input.mediaIds.map((id) => parseId(id, 'El audio')))]
    : []
  if (mediaIds.length > 100) {
    throw new Error('Una campaña no puede tener más de 100 audios.')
  }

  const advertiserId = optionalId(input.advertiserId, 'El anunciante')
  const advertiserName = optionalText(input.advertiserName, 'El nombre del anunciante', 120)
  if (!advertiserId && !advertiserName) {
    throw new Error('Selecciona un anunciante o escribe uno nuevo.')
  }

  const rule: Omit<AdRuleSummary, 'id'> = {
    daysOfWeek,
    startTime: time(ruleInput.startTime, 'La hora de inicio de pauta'),
    endTime: time(ruleInput.endTime, 'La hora de fin de pauta'),
    maxPerHour: integer(ruleInput.maxPerHour ?? 0, 'El máximo por hora', 0, 1000),
    maxPerDay: integer(ruleInput.maxPerDay ?? 0, 'El máximo por día', 0, 1000),
    minSeparationMinutes: integer(
      ruleInput.minSeparationMinutes ?? 0,
      'La separación mínima',
      0,
      1440
    )
  }
  if (rule.startTime >= rule.endTime) {
    throw new Error('La franja de pauta no es válida.')
  }

  return {
    id: optionalId(input.id, 'La campaña'),
    advertiserId,
    advertiserName: advertiserName ?? undefined,
    advertiserContact: optionalText(input.advertiserContact, 'El contacto del anunciante', 200),
    name: text(input.name, 'El nombre de la campaña', 160),
    startDate,
    endDate,
    priority: integer(input.priority ?? 0, 'La prioridad', 0, 1000),
    active: boolean(input.active, 'El estado de la campaña'),
    mediaIds,
    rule
  }
}

export function parseSettingsInput(value: unknown): SettingsInput {
  const input = record(value)
  return {
    stationName: text(input.stationName, 'El nombre de la emisora', 100),
    timezone: text(input.timezone, 'La zona horaria', 100),
    crossfadeMs: integer(input.crossfadeMs ?? 3000, 'El crossfade', 0, 10_000),
    volume: number(input.volume ?? 0.8, 'El volumen', 0, 1)
  }
}
