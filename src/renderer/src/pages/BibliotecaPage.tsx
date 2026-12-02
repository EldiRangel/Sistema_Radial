import { AlertTriangle, Clock3, Filter, Music2, Search, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { getLibraryStats, LIBRARY_MOCK } from '../mocks/library'

const TYPE_LABELS: Record<string, string> = {
  cancion: 'Canción',
  jingle: 'Jingle',
  cuna: 'Cuña',
  promo: 'Promo'
}

export function BibliotecaPage() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'todos' | 'disponible' | 'faltante'>('todos')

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

  const stats = getLibraryStats(LIBRARY_MOCK)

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
          value={String(stats.total)}
          hint="Pistas, cuñas y jingles"
          icon={Music2}
        />
        <StatCard
          label="Duración total"
          value={stats.duration}
          hint="Horas de contenido"
          icon={Clock3}
        />
        <StatCard
          label="Archivos faltantes"
          value={String(stats.missing)}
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
            <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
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
                  <th>Título</th>
                  <th>Artista</th>
                  <th>Tipo</th>
                  <th>Duración</th>
                  <th>Estado</th>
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
                    <td className="table-mono">{item.duration}</td>
                    <td>
                      <StatusBadge tone={item.status === 'disponible' ? 'success' : 'danger'}>
                        {item.status === 'disponible' ? 'Disponible' : 'Faltante'}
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
