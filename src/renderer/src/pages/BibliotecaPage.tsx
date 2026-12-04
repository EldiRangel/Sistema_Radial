import {
  AlertTriangle,
  Clock3,
  Filter,
  Music2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { MediaInput, MediaItem, MediaStatus, MediaType } from '@shared/types/domain'
import { formatDuration } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { Notice } from '../components/ui/Notice'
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

interface MediaFormState {
  title: string
  artist: string
  genre: string
  type: MediaType
  cueIn: string
  cueOut: string
  fadeIn: string
  fadeOut: string
}

const EMPTY_FORM: MediaFormState = {
  title: '',
  artist: '',
  genre: '',
  type: 'cancion',
  cueIn: '0',
  cueOut: '0',
  fadeIn: '0',
  fadeOut: '0'
}

function matchesQuery(item: MediaItem, query: string): boolean {
  if (!query) {
    return true
  }
  return [item.title, item.artist ?? '', item.genre ?? ''].some((value) =>
    value.toLowerCase().includes(query)
  )
}

function toSeconds(value: number): string {
  return (value / 1000).toFixed(2).replace(/\.?0+$/, '')
}

function toMilliseconds(value: string): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 1000)) : 0
}

export function BibliotecaPage() {
  const { data, loading, error, reload } = useLibrary()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('todos')
  const [editing, setEditing] = useState<MediaItem | null>(null)
  const [form, setForm] = useState<MediaFormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [importing, setImporting] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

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

  const openEditor = (item: MediaItem) => {
    setEditing(item)
    setForm({
      title: item.title,
      artist: item.artist ?? '',
      genre: item.genre ?? '',
      type: item.type,
      cueIn: toSeconds(item.cueInMs),
      cueOut: toSeconds(item.cueOutMs),
      fadeIn: toSeconds(item.fadeInMs),
      fadeOut: toSeconds(item.fadeOutMs)
    })
  }

  const handleImport = async () => {
    setImporting(true)
    setNotice(null)
    try {
      const result = await window.radioflow.media.import()
      if (result.canceled) {
        return
      }
      reload()
      if (result.errors.length > 0) {
        setNotice({
          tone: result.imported.length > 0 ? 'success' : 'error',
          message: [
            result.imported.length > 0
              ? `${result.imported.length} audio(s) importado(s).`
              : 'No se pudo importar ningún audio.',
            ...result.errors
          ].join(' ')
        })
      } else {
        setNotice({
          tone: 'success',
          message: `${result.imported.length} audio(s) importado(s) correctamente.`
        })
      }
    } catch (reason) {
      setNotice({
        tone: 'error',
        message: reason instanceof Error ? reason.message : 'No se pudo importar el audio.'
      })
    } finally {
      setImporting(false)
    }
  }

  const handleSave = async () => {
    if (!editing) {
      return
    }
    setSaving(true)
    setNotice(null)
    try {
      const input: MediaInput = {
        title: form.title,
        artist: form.artist || null,
        genre: form.genre || null,
        type: form.type,
        cueInMs: toMilliseconds(form.cueIn),
        cueOutMs: toMilliseconds(form.cueOut),
        fadeInMs: toMilliseconds(form.fadeIn),
        fadeOutMs: toMilliseconds(form.fadeOut)
      }
      await window.radioflow.media.update(editing.id, input)
      setEditing(null)
      setNotice({ tone: 'success', message: 'Audio actualizado.' })
      reload()
    } catch (reason) {
      setNotice({
        tone: 'error',
        message: reason instanceof Error ? reason.message : 'No se pudo guardar el audio.'
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item: MediaItem) => {
    if (!window.confirm(`¿Eliminar "${item.title}" de la biblioteca?`)) {
      return
    }
    setNotice(null)
    try {
      await window.radioflow.media.remove(item.id)
      setNotice({ tone: 'success', message: 'Audio eliminado.' })
      reload()
    } catch (reason) {
      setNotice({
        tone: 'error',
        message: reason instanceof Error ? reason.message : 'No se pudo eliminar el audio.'
      })
    }
  }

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
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => void handleImport()}
              disabled={importing}
            >
              <Upload size={16} />
              {importing ? 'Importando...' : 'Importar audio'}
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

      {notice ? (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.message}
        </Notice>
      ) : null}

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
                  <th scope="col">Acciones</th>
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
                    <td>
                      <div className="row-actions">
                        <button
                          className="icon-button icon-button--small"
                          type="button"
                          onClick={() => openEditor(item)}
                          aria-label={`Editar ${item.title}`}
                          title="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="icon-button icon-button--small icon-button--danger"
                          type="button"
                          onClick={() => void handleDelete(item)}
                          aria-label={`Eliminar ${item.title}`}
                          title="Eliminar"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={editing !== null}
        title="Editar audio"
        subtitle={editing ? editing.storageKey : undefined}
        size="lg"
        onClose={() => setEditing(null)}
        footer={
          <>
            <button className="btn btn--ghost" type="button" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </>
        }
      >
        <div className="form-grid">
          <label className="form-field form-field--wide">
            <span>Título</span>
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              maxLength={200}
            />
          </label>
          <label className="form-field">
            <span>Artista</span>
            <input
              value={form.artist}
              onChange={(event) => setForm({ ...form, artist: event.target.value })}
              maxLength={200}
            />
          </label>
          <label className="form-field">
            <span>Género</span>
            <input
              value={form.genre}
              onChange={(event) => setForm({ ...form, genre: event.target.value })}
              maxLength={200}
            />
          </label>
          <label className="form-field">
            <span>Tipo</span>
            <select
              value={form.type}
              onChange={(event) => setForm({ ...form, type: event.target.value as MediaType })}
            >
              <option value="cancion">Canción</option>
              <option value="jingle">Jingle</option>
              <option value="cuna">Cuña</option>
              <option value="promo">Promo</option>
              <option value="noticia">Noticia</option>
            </select>
          </label>
          <label className="form-field">
            <span>Duración</span>
            <input value={editing ? formatDuration(editing.durationMs) : '—'} readOnly />
          </label>
          <label className="form-field">
            <span>Cue in (segundos)</span>
            <input
              type="number"
              min={0}
              step={0.1}
              value={form.cueIn}
              onChange={(event) => setForm({ ...form, cueIn: event.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Cue out (segundos, 0 = final)</span>
            <input
              type="number"
              min={0}
              step={0.1}
              value={form.cueOut}
              onChange={(event) => setForm({ ...form, cueOut: event.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Fade in (segundos)</span>
            <input
              type="number"
              min={0}
              step={0.1}
              value={form.fadeIn}
              onChange={(event) => setForm({ ...form, fadeIn: event.target.value })}
            />
          </label>
          <label className="form-field">
            <span>Fade out (segundos)</span>
            <input
              type="number"
              min={0}
              step={0.1}
              value={form.fadeOut}
              onChange={(event) => setForm({ ...form, fadeOut: event.target.value })}
            />
          </label>
        </div>
      </Modal>
    </section>
  )
}
