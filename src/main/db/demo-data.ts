import type { MediaStatus, MediaType } from '../../shared/types/domain'

export interface DemoMedia {
  title: string
  artist: string
  genre: string
  type: MediaType
  durationMs: number
  storageKey: string
  status: MediaStatus
}

// 20 audios de demostración. Los archivos WAV se generan en <userData>/media
// la primera vez que arranca la app (ver media-files.ts).
export const DEMO_MEDIA: readonly DemoMedia[] = [
  {
    title: 'Apertura Mañana RadioFlow',
    artist: 'Producción',
    genre: 'Institucional',
    type: 'jingle',
    durationMs: 12_000,
    storageKey: 'jingles/apertura-manana.wav',
    status: 'disponible'
  },
  {
    title: 'Café con Noticias - Entrada',
    artist: 'Equipo Noticias',
    genre: 'Noticiero',
    type: 'jingle',
    durationMs: 9_000,
    storageKey: 'jingles/cafe-noticias.wav',
    status: 'disponible'
  },
  {
    title: 'Promo Supermercado Central',
    artist: 'Comercial',
    genre: 'Publicidad',
    type: 'cuna',
    durationMs: 30_000,
    storageKey: 'cunas/supermercado-central.wav',
    status: 'disponible'
  },
  {
    title: 'Luz de Ciudad',
    artist: 'Banda Horizonte',
    genre: 'Pop',
    type: 'cancion',
    durationMs: 95_000,
    storageKey: 'musica/luz-de-ciudad.wav',
    status: 'disponible'
  },
  {
    title: 'Promo Fin de Semana',
    artist: 'Producción',
    genre: 'Promoción',
    type: 'promo',
    durationMs: 18_000,
    storageKey: 'promos/fin-de-semana.wav',
    status: 'faltante'
  },
  {
    title: 'Camino al Mar',
    artist: 'Los Costeros',
    genre: 'Tropical',
    type: 'cancion',
    durationMs: 88_000,
    storageKey: 'musica/camino-al-mar.wav',
    status: 'disponible'
  },
  {
    title: 'Noche Eléctrica',
    artist: 'Synthia',
    genre: 'Electrónica',
    type: 'cancion',
    durationMs: 102_000,
    storageKey: 'musica/noche-electrica.wav',
    status: 'disponible'
  },
  {
    title: 'Corazón de Acero',
    artist: 'Ruta 7',
    genre: 'Rock',
    type: 'cancion',
    durationMs: 110_000,
    storageKey: 'musica/corazon-de-acero.wav',
    status: 'disponible'
  },
  {
    title: 'Bailando en la Plaza',
    artist: 'Sonora Caribe',
    genre: 'Salsa',
    type: 'cancion',
    durationMs: 96_000,
    storageKey: 'musica/bailando-en-la-plaza.wav',
    status: 'disponible'
  },
  {
    title: 'Cielo Abierto',
    artist: 'Mar Abierto',
    genre: 'Balada',
    type: 'cancion',
    durationMs: 105_000,
    storageKey: 'musica/cielo-abierto.wav',
    status: 'disponible'
  },
  {
    title: 'Hora Exacta',
    artist: 'Producción',
    genre: 'Institucional',
    type: 'jingle',
    durationMs: 6_000,
    storageKey: 'jingles/hora-exacta.wav',
    status: 'disponible'
  },
  {
    title: 'Cierre de Programa',
    artist: 'Producción',
    genre: 'Institucional',
    type: 'jingle',
    durationMs: 7_000,
    storageKey: 'jingles/cierre-programa.wav',
    status: 'disponible'
  },
  {
    title: 'Ferretería El Tornillo',
    artist: 'Comercial',
    genre: 'Publicidad',
    type: 'cuna',
    durationMs: 25_000,
    storageKey: 'cunas/ferreteria-el-tornillo.wav',
    status: 'disponible'
  },
  {
    title: 'Panadería La Espiga',
    artist: 'Comercial',
    genre: 'Publicidad',
    type: 'cuna',
    durationMs: 20_000,
    storageKey: 'cunas/panaderia-la-espiga.wav',
    status: 'disponible'
  },
  {
    title: 'Clínica San Rafael',
    artist: 'Comercial',
    genre: 'Publicidad',
    type: 'cuna',
    durationMs: 28_000,
    storageKey: 'cunas/clinica-san-rafael.wav',
    status: 'disponible'
  },
  {
    title: 'Especial Deportivo',
    artist: 'Producción',
    genre: 'Promoción',
    type: 'promo',
    durationMs: 15_000,
    storageKey: 'promos/especial-deportivo.wav',
    status: 'disponible'
  },
  {
    title: 'Noche de Éxitos',
    artist: 'Producción',
    genre: 'Promoción',
    type: 'promo',
    durationMs: 14_000,
    storageKey: 'promos/noche-de-exitos.wav',
    status: 'disponible'
  },
  {
    title: 'Boletín del Mediodía',
    artist: 'Equipo Noticias',
    genre: 'Noticiero',
    type: 'noticia',
    durationMs: 45_000,
    storageKey: 'noticias/boletin-mediodia.wav',
    status: 'disponible'
  },
  {
    title: 'Resumen Deportivo',
    artist: 'Equipo Noticias',
    genre: 'Deportes',
    type: 'noticia',
    durationMs: 40_000,
    storageKey: 'noticias/resumen-deportivo.wav',
    status: 'disponible'
  },
  {
    title: 'Amanecer Andino',
    artist: 'Grupo Altura',
    genre: 'Folclore',
    type: 'cancion',
    durationMs: 92_000,
    storageKey: 'musica/amanecer-andino.wav',
    status: 'disponible'
  }
]

export const DEMO_PROGRAMS = [
  { name: 'Amanecer RadioFlow', description: 'Música y noticias de la mañana' },
  { name: 'Café con Noticias', description: 'Noticiero matutino' },
  { name: 'Tarde Musical', description: 'Éxitos y solicitudes de la audiencia' },
  { name: 'Especial Deportivo', description: 'Análisis y resultados' },
  { name: 'Noche de Éxitos', description: 'Música para cerrar el día' },
  { name: 'Fin de Semana en RadioFlow', description: 'Programación especial de fin de semana' }
] as const

export interface DemoBlock {
  dayOfWeek: number
  startTime: string
  endTime: string
  program: string
  items: readonly string[]
}

export const DEMO_SCHEDULE: readonly DemoBlock[] = [
  {
    dayOfWeek: 1,
    startTime: '06:00',
    endTime: '08:00',
    program: 'Amanecer RadioFlow',
    items: [
      'jingles/apertura-manana.wav',
      'musica/amanecer-andino.wav',
      'cunas/panaderia-la-espiga.wav',
      'musica/luz-de-ciudad.wav',
      'jingles/hora-exacta.wav',
      'noticias/boletin-mediodia.wav'
    ]
  },
  {
    dayOfWeek: 1,
    startTime: '08:00',
    endTime: '10:00',
    program: 'Café con Noticias',
    items: [
      'jingles/cafe-noticias.wav',
      'noticias/boletin-mediodia.wav',
      'cunas/supermercado-central.wav',
      'noticias/resumen-deportivo.wav',
      'promos/noche-de-exitos.wav'
    ]
  },
  {
    dayOfWeek: 1,
    startTime: '14:00',
    endTime: '16:00',
    program: 'Tarde Musical',
    items: [
      'musica/camino-al-mar.wav',
      'cunas/ferreteria-el-tornillo.wav',
      'musica/bailando-en-la-plaza.wav',
      'promos/especial-deportivo.wav',
      'musica/cielo-abierto.wav'
    ]
  },
  {
    dayOfWeek: 1,
    startTime: '18:00',
    endTime: '19:00',
    program: 'Especial Deportivo',
    items: [
      'promos/especial-deportivo.wav',
      'noticias/resumen-deportivo.wav',
      'cunas/clinica-san-rafael.wav',
      'musica/corazon-de-acero.wav'
    ]
  },
  {
    dayOfWeek: 2,
    startTime: '06:00',
    endTime: '08:00',
    program: 'Amanecer RadioFlow',
    items: [
      'jingles/apertura-manana.wav',
      'musica/cielo-abierto.wav',
      'cunas/panaderia-la-espiga.wav',
      'musica/luz-de-ciudad.wav'
    ]
  },
  {
    dayOfWeek: 2,
    startTime: '08:00',
    endTime: '10:00',
    program: 'Café con Noticias',
    items: [
      'jingles/cafe-noticias.wav',
      'noticias/boletin-mediodia.wav',
      'cunas/supermercado-central.wav',
      'noticias/resumen-deportivo.wav'
    ]
  },
  {
    dayOfWeek: 2,
    startTime: '14:00',
    endTime: '16:00',
    program: 'Tarde Musical',
    items: [
      'musica/camino-al-mar.wav',
      'cunas/ferreteria-el-tornillo.wav',
      'musica/noche-electrica.wav',
      'promos/noche-de-exitos.wav',
      'musica/bailando-en-la-plaza.wav'
    ]
  },
  {
    dayOfWeek: 3,
    startTime: '06:00',
    endTime: '08:00',
    program: 'Amanecer RadioFlow',
    items: [
      'jingles/apertura-manana.wav',
      'musica/amanecer-andino.wav',
      'cunas/panaderia-la-espiga.wav',
      'musica/corazon-de-acero.wav'
    ]
  },
  {
    dayOfWeek: 3,
    startTime: '08:00',
    endTime: '10:00',
    program: 'Café con Noticias',
    items: [
      'jingles/cafe-noticias.wav',
      'noticias/boletin-mediodia.wav',
      'cunas/clinica-san-rafael.wav',
      'noticias/resumen-deportivo.wav'
    ]
  },
  {
    dayOfWeek: 3,
    startTime: '18:00',
    endTime: '19:00',
    program: 'Especial Deportivo',
    items: [
      'promos/especial-deportivo.wav',
      'noticias/resumen-deportivo.wav',
      'cunas/ferreteria-el-tornillo.wav',
      'musica/luz-de-ciudad.wav'
    ]
  },
  {
    dayOfWeek: 4,
    startTime: '06:00',
    endTime: '08:00',
    program: 'Amanecer RadioFlow',
    items: [
      'jingles/apertura-manana.wav',
      'musica/luz-de-ciudad.wav',
      'cunas/supermercado-central.wav',
      'musica/camino-al-mar.wav'
    ]
  },
  {
    dayOfWeek: 4,
    startTime: '08:00',
    endTime: '10:00',
    program: 'Café con Noticias',
    items: [
      'jingles/cafe-noticias.wav',
      'noticias/boletin-mediodia.wav',
      'cunas/panaderia-la-espiga.wav',
      'noticias/resumen-deportivo.wav'
    ]
  },
  {
    dayOfWeek: 4,
    startTime: '14:00',
    endTime: '16:00',
    program: 'Tarde Musical',
    items: [
      'musica/bailando-en-la-plaza.wav',
      'cunas/clinica-san-rafael.wav',
      'musica/cielo-abierto.wav',
      'promos/noche-de-exitos.wav',
      'musica/amanecer-andino.wav'
    ]
  },
  {
    dayOfWeek: 5,
    startTime: '06:00',
    endTime: '08:00',
    program: 'Amanecer RadioFlow',
    items: [
      'jingles/apertura-manana.wav',
      'musica/cielo-abierto.wav',
      'cunas/ferreteria-el-tornillo.wav',
      'musica/corazon-de-acero.wav'
    ]
  },
  {
    dayOfWeek: 5,
    startTime: '08:00',
    endTime: '10:00',
    program: 'Café con Noticias',
    items: [
      'jingles/cafe-noticias.wav',
      'noticias/boletin-mediodia.wav',
      'cunas/supermercado-central.wav',
      'noticias/resumen-deportivo.wav'
    ]
  },
  {
    dayOfWeek: 5,
    startTime: '18:00',
    endTime: '20:00',
    program: 'Noche de Éxitos',
    items: [
      'promos/noche-de-exitos.wav',
      'musica/noche-electrica.wav',
      'musica/luz-de-ciudad.wav',
      'musica/bailando-en-la-plaza.wav',
      'cunas/clinica-san-rafael.wav',
      'jingles/cierre-programa.wav'
    ]
  },
  {
    dayOfWeek: 6,
    startTime: '09:00',
    endTime: '12:00',
    program: 'Fin de Semana en RadioFlow',
    items: [
      'jingles/apertura-manana.wav',
      'musica/camino-al-mar.wav',
      'cunas/panaderia-la-espiga.wav',
      'musica/bailando-en-la-plaza.wav',
      'musica/cielo-abierto.wav',
      'cunas/supermercado-central.wav'
    ]
  },
  {
    dayOfWeek: 6,
    startTime: '18:00',
    endTime: '20:00',
    program: 'Noche de Éxitos',
    items: [
      'promos/noche-de-exitos.wav',
      'musica/noche-electrica.wav',
      'musica/corazon-de-acero.wav',
      'musica/amanecer-andino.wav',
      'cunas/clinica-san-rafael.wav',
      'jingles/cierre-programa.wav'
    ]
  },
  {
    dayOfWeek: 7,
    startTime: '09:00',
    endTime: '12:00',
    program: 'Fin de Semana en RadioFlow',
    items: [
      'jingles/apertura-manana.wav',
      'musica/luz-de-ciudad.wav',
      'cunas/supermercado-central.wav',
      'musica/cielo-abierto.wav',
      'musica/camino-al-mar.wav',
      'promos/especial-deportivo.wav'
    ]
  },
  {
    dayOfWeek: 7,
    startTime: '16:00',
    endTime: '18:00',
    program: 'Tarde Musical',
    items: [
      'musica/bailando-en-la-plaza.wav',
      'cunas/ferreteria-el-tornillo.wav',
      'musica/noche-electrica.wav',
      'musica/corazon-de-acero.wav'
    ]
  }
]

export const DEMO_DRAFT_BLOCK: DemoBlock = {
  dayOfWeek: 2,
  startTime: '16:00',
  endTime: '18:00',
  program: 'Tarde Musical',
  items: [
    'musica/cielo-abierto.wav',
    'cunas/panaderia-la-espiga.wav',
    'musica/amanecer-andino.wav',
    'promos/noche-de-exitos.wav'
  ]
}
