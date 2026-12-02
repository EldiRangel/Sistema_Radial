import { AlertTriangle, Clock3, Filter, Music2, Search, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDuration } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { getLibraryStats, LIBRARY_MOCK } from '../mocks/library'
import type { MockAudioItem } from '../mocks/library'

type StatusFilter = 'todos' | MockAudioItem['status']

const TYPE_LABELS: Record<MockAudioItem['type'], string> = {
  cancion: 'Canción',
  jingle: 'Jingle',
  cuna: 'Cuña',
  promo: 'Promo'
}

const STATUS_META: Record<MockAudioItem['status'], { label: string; tone: 'success' | 'danger' }> =
  {
    disponible: { label: 'Disponible', tone: 'success' },
    faltante: { label: 'Faltante', tone: 'danger' }
  }

const LIBRARY_STATS = getLibraryStats(LIBRARY_MOCK)

export function BibliotecaPage() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('todos')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return LIBRARY_MOCK.filter((item) => {
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q) ||
        item.genre.toLowerCase().includes(q)
      const matchesFilter = filter === 'todos' || item.status === filter
      return matchesQuery && matchesFilter
    })
  }, [query, filter])

  return (
    <section className="page">
      <PageHeader
        eyebrow="Contenido"
        title="Biblioteca multimedia"
        description="Importa, clasifica y encuentra los audios de la emisora."
        actions={
          <button className="btn btn--primary" type="button" disabled>
            <Upload size={16} />
            Importar audio
          </button>
        }
      />

      <div className="stats-grid stats-grid--three">
        <StatCard
          label="Audios"
          value={String(LIBRARY_STATS.total)}
          hint="Pistas, cuñas y jingles"
          icon={Music2}
        />
        <StatCard
          label="Duración total"
          value={LIBRARY_STATS.duration}
          hint="Contenido disponible"
          icon={Clock3}
        />
        <StatCard
          label="Archivos faltantes"
          value={String(LIBRARY_STATS.missing)}
          hint="Requieren atención"
          icon={AlertTriangle}
        />
      </div>

      <Panel title="Audios de la emisora" subtitle="Biblioteca local (mock)">
        <div className="toolbar">
          <label className="search-field">
            <Search size={16} />
            <input
              type="search"
              placeholder="Buscar por título, artista o género..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Buscar audios"
            />
          </label>
          <label className="filter-field" aria-label="Filtrar por estado">
            <Filter size={16} />
            <select value={filter} onChange={(e) => setFilter(e.target.value as StatusFilter)}>
              <option value="todos">Todos</option>
              <option value="disponible">Disponibles</option>
              <option value="faltante">Faltantes</option>
            </select>
          </label>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Music2}
            title="No hay resultados"
            description="Prueba con otro término de búsqueda o cambia el filtro."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Título</th>
                  <th scope="col">Artista</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Duración</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="table-title">
                        <strong>{item.title}</strong>
                        <span>{item.genre}</span>
                      </div>
                    </td>
                    <td>{item.artist}</td>
                    <td>{TYPE_LABELS[item.type]}</td>
                    <td className="table-mono">{formatDuration(item.durationSeconds * 1000)}</td>
                    <td>
                      <StatusBadge tone={STATUS_META[item.status].tone}>
                        {STATUS_META[item.status].label}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </section>
  )
}
