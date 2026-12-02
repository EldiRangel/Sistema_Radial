import type { AudioTrack } from '@shared/types/audio'
import { formatDuration } from '@shared/utils/format'

export interface MockAudioItem extends AudioTrack {
  artist: string
  genre: string
  type: 'cancion' | 'jingle' | 'cuna' | 'promo'
  status: 'disponible' | 'faltante'
}

export const LIBRARY_MOCK: MockAudioItem[] = [
  {
    id: 'aud-001',
    title: 'Apertura Mañana RadioFlow',
    artist: 'Producción',
    genre: 'Institucional',
    durationSeconds: 12,
    type: 'jingle',
    storageKey: 'jingles/apertura-manana.wav',
    status: 'disponible'
  },
  {
    id: 'aud-002',
    title: 'Café con Noticias - Entrada',
    artist: 'Equipo Noticias',
    genre: 'Noticiero',
    durationSeconds: 8,
    type: 'jingle',
    storageKey: 'jingles/cafe-noticias.wav',
    status: 'disponible'
  },
  {
    id: 'aud-003',
    title: 'Promo Supermercado Central',
    artist: 'Comercial',
    genre: 'Publicidad',
    durationSeconds: 30,
    type: 'cuna',
    storageKey: 'cunas/supermercado-central.wav',
    status: 'disponible'
  },
  {
    id: 'aud-004',
    title: 'Luz de Ciudad',
    artist: 'Banda Horizonte',
    genre: 'Pop',
    durationSeconds: 222,
    type: 'cancion',
    storageKey: 'musica/luz-de-ciudad.wav',
    status: 'disponible'
  },
  {
    id: 'aud-005',
    title: 'Promo Fin de Semana',
    artist: 'Producción',
    genre: 'Promoción',
    durationSeconds: 20,
    type: 'promo',
    storageKey: 'promos/fin-de-semana.wav',
    status: 'faltante'
  }
]

export function getLibraryStats(items: MockAudioItem[]) {
  const totalSeconds = items.reduce((total, item) => total + item.durationSeconds, 0)
  const missing = items.filter((item) => item.status === 'faltante').length
  return {
    total: items.length,
    missing,
    duration: formatDuration(totalSeconds * 1000)
  }
}
