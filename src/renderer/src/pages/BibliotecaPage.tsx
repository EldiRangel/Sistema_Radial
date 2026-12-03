import { AlertTriangle, Clock3, Filter, Music2, RefreshCw, Search, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { MediaItem, MediaStatus, MediaType } from '@shared/types/domain'
import { formatDuration } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useLibrary } from '../hooks/useRadioFlowData'

type StatusFilter = 'todos' | MediaStatus
type TypeFilter = 'todos' | MediaType

const TYPE_LABELS: Record<MediaType, string> = {
  cancion: 'Canción',
  jingle: 'Jingle',
  cuna: 'Cuña',
  promo: 'Promo',
  noticia: 'Noticia'
}

const STATUS_META: Record<MediaStatus, { label: string; tone: 'success' | 'danger' }> = {
  disponible: { label: 'Disponible', tone: 'success' },
  faltante: { label: 'Faltante', tone: 'danger' }
}

function matchesQuery(item: MediaItem, query: string): boolean {
  if (!query) {
    return true
  }
  return [item.title, item.artist ?? '', item.genre ?? ''].some((value) =>
    value.toLowerCase().includes(query)
  )
}

export function BibliotecaPage() {
  const { data, loading, error, reload } = useLibrary()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('todos')

  const items = useMemo(() => data ?? [], [data])
  const stats = useMemo(() => {
    const totalMs = items.reduce((total, item) => total + item.durationMs, 0)
    return {
      total: items.length,
      duration: formatDuration(totalMs),
      missing: items.filter((item) => item.status === 'faltante').length
    }
  }, [items])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter(
      (item) =>
        matchesQuery(item, q) &&
        (statusFilter === 'todos' || item.status === statusFilter) &&
        (typeFilter === 'todos' || item.type === typeFilter)
    )
  }, [items, query, statusFilter, typeFilter])

  return (
    <section className="page">
      <PageHeader
        eyebrow="Contenido"
        title="Biblioteca multimedia"
        description="Importa, clasifica y encuentra los audios de la emisora."
        actions={
          <>
            <button className="btn btn--ghost" type="button" onClick={reload} disabled={loading}>
              <RefreshCw size={16} />
              Actualizar
            </button>
            <button className="btn btn--primary" type="button" disabled>
              <Upload size={16} />
              Importar audio
            </button>
          </>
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
          hint="Contenido disponible"
          icon={Clock3}
        />
        <StatCard
          label="Archivos faltantes"
          value={String(stats.missing)}
          hint="Requieren atención"
          icon={AlertTriangle}
        />
      </div>

      <Panel title="Audios de la emisora" subtitle="Biblioteca local · datos reales">
        <div className="toolbar">
          <label className="search-field">
            <Search size={16} />
            <input
              type="search"
              placeholder="Buscar por título, artista o género..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Buscar audios"
            />
          </label>
          <label className="filter-field" aria-label="Filtrar por tipo">
            <Filter size={16} />
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
            >
              <option value="todos">Todos los tipos</option>
              <option value="cancion">Canciones</option>
              <option value="jingle">Jingles</option>
              <option value="cuna">Cuñas</option>
              <option value="promo">Promos</option>
              <option value="noticia">Noticias</option>
            </select>
          </label>
          <label className="filter-field" aria-label="Filtrar por estado">
            <Filter size={16} />
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            >
              <option value="todos">Todos</option>
              <option value="disponible">Disponibles</option>
              <option value="faltante">Faltantes</option>
            </select>
          </label>
        </div>

        {error ? (
          <div className="inline-alert" role="alert">
            <AlertTriangle size={16} />
            <span>{error}</span>
            <button className="btn btn--ghost" type="button" onClick={reload}>
              Reintentar
            </button>
          </div>
        ) : null}

        {loading && items.length === 0 ? (
          <p className="loading-line">Cargando biblioteca...</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Music2}
            title="No hay resultados"
            description="Prueba con otro término de búsqueda o cambia los filtros."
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
                        <span>{item.genre ?? 'Sin género'}</span>
                      </div>
                    </td>
                    <td>{item.artist ?? '—'}</td>
                    <td>{TYPE_LABELS[item.type]}</td>
                    <td className="table-mono">{formatDuration(item.durationMs)}</td>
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
