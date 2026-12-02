export interface MockAudioItem {
  id: string
  title: string
  artist: string
  genre: string
  duration: string
  type: 'cancion' | 'jingle' | 'cuna' | 'promo'
  storageKey: string
  status: 'disponible' | 'faltante'
}

export const LIBRARY_MOCK: MockAudioItem[] = [
  {
    id: 'aud-001',
    title: 'Apertura Mañana RadioFlow',
    artist: 'Producción',
    genre: 'Institucional',
    duration: '0:12',
    type: 'jingle',
    storageKey: 'jingles/apertura-manana.wav',
    status: 'disponible'
  },
  {
    id: 'aud-002',
    title: 'Café con Noticias - Entrada',
    artist: 'Equipo Noticias',
    genre: 'Noticiero',
    duration: '0:08',
    type: 'jingle',
    storageKey: 'jingles/cafe-noticias.wav',
    status: 'disponible'
  },
  {
    id: 'aud-003',
    title: 'Promo Supermercado Central',
    artist: 'Comercial',
    genre: 'Publicidad',
    duration: '0:30',
    type: 'cuna',
    storageKey: 'cunas/supermercado-central.wav',
    status: 'disponible'
  },
  {
    id: 'aud-004',
    title: 'Luz de Ciudad',
    artist: 'Banda Horizonte',
    genre: 'Pop',
    duration: '3:42',
    type: 'cancion',
    storageKey: 'musica/luz-de-ciudad.wav',
    status: 'disponible'
  },
  {
    id: 'aud-005',
    title: 'Promo Fin de Semana',
    artist: 'Producción',
    genre: 'Promoción',
    duration: '0:20',
    type: 'promo',
    storageKey: 'promos/fin-de-semana.wav',
    status: 'faltante'
  }
]

export function getLibraryStats(items: MockAudioItem[]) {
  const missing = items.filter((item) => item.status === 'faltante').length
  return {
    total: items.length,
    missing,
    duration: '4:52'
  }
}
