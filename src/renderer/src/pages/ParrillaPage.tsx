import {
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  ShieldAlert,
  Trash2
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type {
  MediaItem,
  ProgramOption,
  ScheduleBlock,
  ScheduleItem,
  ScheduleVersionSummary
} from '@shared/types/domain'
import { formatDuration } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { Notice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  useLibrary,
  usePrograms,
  useScheduleVersion,
  useScheduleVersions
} from '../hooks/useRadioFlowData'
import { countOverlaps, getIsoDayOfWeek, getWeekDates, WEEK_DAYS } from '../lib/week'

interface BlockFormState {
  id?: number
  programId: string
  dayOfWeek: string
  startTime: string
  endTime: string
}

interface VersionFormState {
  name: string
  copy: boolean
}

const EMPTY_BLOCK_FORM: BlockFormState = {
  programId: '',
  dayOfWeek: '1',
  startTime: '06:00',
  endTime: '08:00'
}

const STATUS_META: Record<
  ScheduleVersionSummary['status'],
  { label: string; tone: 'success' | 'warning' }
> = {
  publicada: { label: 'Publicada', tone: 'success' },
  borrador: { label: 'Borrador', tone: 'warning' }
}

function ScheduleItemList({
  items,
  editable,
  onMove,
  onRemove
}: {
  items: ScheduleItem[]
  editable: boolean
  onMove: (id: number, direction: 'up' | 'down') => void
  onRemove: (id: number) => void
}) {
  return (
    <ul className="schedule-items">
      {items.map((item, index) => (
        <li key={item.id}>
          <span className="schedule-items__position">{item.position}</span>
          <span className="schedule-items__title">{item.title}</span>
          <span className="schedule-items__meta">{formatDuration(item.durationMs)}</span>
          {item.status === 'faltante' ? <StatusBadge tone="danger">Faltante</StatusBadge> : null}
          {editable ? (
            <span className="schedule-items__actions">
              <button
                className="icon-button icon-button--small"
                type="button"
                onClick={() => onMove(item.id, 'up')}
                disabled={index === 0}
                aria-label={`Subir ${item.title}`}
                title="Subir"
              >
                <ChevronUp size={14} />
              </button>
              <button
                className="icon-button icon-button--small"
                type="button"
                onClick={() => onMove(item.id, 'down')}
                disabled={index === items.length - 1}
                aria-label={`Bajar ${item.title}`}
                title="Bajar"
              >
                <ChevronDown size={14} />
              </button>
              <button
                className="icon-button icon-button--small icon-button--danger"
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Quitar ${item.title}`}
                title="Quitar del bloque"
              >
                <Trash2 size={14} />
              </button>
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

function ScheduleCard({
  block,
  editable,
  onEdit,
  onDelete,
  onAddItem,
  onMoveItem,
  onRemoveItem
}: {
  block: ScheduleBlock
  editable: boolean
  onEdit: () => void
  onDelete: () => void
  onAddItem: () => void
  onMoveItem: (id: number, direction: 'up' | 'down') => void
  onRemoveItem: (id: number) => void
}) {
  return (
    <article className="schedule-card schedule-card--stacked">
      <div className="schedule-card__body">
        <div>
          <span className="schedule-card__time">
            {block.startTime} – {block.endTime}
          </span>
          <h3>{block.programName ?? 'Bloque sin programa'}</h3>
          <p>{block.items.length} elementos programados</p>
        </div>
        <div className="schedule-card__actions">
          <StatusBadge tone={editable ? 'warning' : 'success'}>
            {editable ? 'Borrador' : 'Publicado'}
          </StatusBadge>
          {editable ? (
            <div className="row-actions">
              <button
                className="icon-button icon-button--small"
                type="button"
                onClick={onEdit}
                aria-label={`Editar bloque ${block.startTime}`}
                title="Editar bloque"
              >
                <Pencil size={15} />
              </button>
              <button
                className="icon-button icon-button--small icon-button--danger"
                type="button"
                onClick={onDelete}
                aria-label={`Eliminar bloque ${block.startTime}`}
                title="Eliminar bloque"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <details className="schedule-details">
        <summary>Ver elementos del bloque</summary>
        {block.items.length > 0 ? (
          <ScheduleItemList
            items={block.items}
            editable={editable}
            onMove={onMoveItem}
            onRemove={onRemoveItem}
          />
        ) : (
          <p className="schedule-details__empty">Este bloque todavía no tiene elementos.</p>
        )}
        {editable ? (
          <button className="btn btn--ghost btn--small" type="button" onClick={onAddItem}>
            <Plus size={14} />
            Agregar elemento
          </button>
        ) : null}
      </details>
    </article>
  )
}

export function ParrillaPage() {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const view = useScheduleVersion(selectedId)
  const versions = useScheduleVersions()
  const programs = usePrograms()
  const library = useLibrary()
  const [activeDay, setActiveDay] = useState(() => getIsoDayOfWeek())
  const [blockForm, setBlockForm] = useState<BlockFormState | null>(null)
  const [itemBlock, setItemBlock] = useState<ScheduleBlock | null>(null)
  const [itemMediaId, setItemMediaId] = useState('')
  const [versionForm, setVersionForm] = useState<VersionFormState | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  const weekDates = getWeekDates()
  const blocks = useMemo(() => view.data?.blocks ?? [], [view.data])
  const currentVersion = view.data?.version ?? null
  const isDraft = currentVersion?.status === 'borrador'
  const dayBlocks = useMemo(
    () => blocks.filter((block) => block.dayOfWeek === activeDay),
    [blocks, activeDay]
  )
  const versionList = versions.data ?? []
  const programList: ProgramOption[] = programs.data ?? []
  const mediaList: MediaItem[] = library.data ?? []

  const stats = useMemo(() => {
    const conflicts = WEEK_DAYS.reduce((total, _, index) => {
      const day = blocks.filter((block) => block.dayOfWeek === index + 1)
      return total + countOverlaps(day)
    }, 0)
    const items = blocks.reduce((total, block) => total + block.items.length, 0)
    return { blocks: blocks.length, items, conflicts }
  }, [blocks])

  const refresh = () => {
    view.reload()
    versions.reload()
  }

  const showError = (reason: unknown, fallback: string) => {
    setNotice({
      tone: 'error',
      message: reason instanceof Error ? reason.message : fallback
    })
  }

  const openNewBlock = () => {
    setBlockForm({
      ...EMPTY_BLOCK_FORM,
      dayOfWeek: String(activeDay),
      programId: programList[0] ? String(programList[0].id) : ''
    })
  }

  const openEditBlock = (block: ScheduleBlock) => {
    setBlockForm({
      id: block.id,
      programId: block.programId ? String(block.programId) : '',
      dayOfWeek: String(block.dayOfWeek),
      startTime: block.startTime,
      endTime: block.endTime
    })
  }

  const handleSaveBlock = async () => {
    if (!blockForm || !currentVersion) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await window.radioflow.schedule.saveBlock({
        id: blockForm.id,
        versionId: currentVersion.id,
        programId: blockForm.programId ? Number(blockForm.programId) : null,
        dayOfWeek: Number(blockForm.dayOfWeek),
        startTime: blockForm.startTime,
        endTime: blockForm.endTime
      })
      setBlockForm(null)
      setActiveDay(Number(blockForm.dayOfWeek))
      setNotice({ tone: 'success', message: 'Bloque guardado.' })
      refresh()
    } catch (reason) {
      showError(reason, 'No se pudo guardar el bloque.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteBlock = async (block: ScheduleBlock) => {
    if (!window.confirm(`¿Eliminar el bloque ${block.startTime}–${block.endTime}?`)) {
      return
    }
    try {
      await window.radioflow.schedule.deleteBlock(block.id)
      setNotice({ tone: 'success', message: 'Bloque eliminado.' })
      refresh()
    } catch (reason) {
      showError(reason, 'No se pudo eliminar el bloque.')
    }
  }

  const openAddItem = (block: ScheduleBlock) => {
    const first = mediaList.find((item) => item.status === 'disponible')
    setItemBlock(block)
    setItemMediaId(first ? String(first.id) : '')
  }

  const handleAddItem = async () => {
    if (!itemBlock || !itemMediaId) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await window.radioflow.schedule.addItem({
        blockId: itemBlock.id,
        mediaId: Number(itemMediaId)
      })
      setItemBlock(null)
      setNotice({ tone: 'success', message: 'Elemento agregado al bloque.' })
      refresh()
    } catch (reason) {
      showError(reason, 'No se pudo agregar el elemento.')
    } finally {
      setBusy(false)
    }
  }

  const handleRemoveItem = async (id: number) => {
    if (!window.confirm('¿Quitar este elemento del bloque?')) {
      return
    }
    try {
      await window.radioflow.schedule.removeItem(id)
      setNotice({ tone: 'success', message: 'Elemento quitado.' })
      refresh()
    } catch (reason) {
      showError(reason, 'No se pudo quitar el elemento.')
    }
  }

  const handleMoveItem = async (id: number, direction: 'up' | 'down') => {
    try {
      await window.radioflow.schedule.moveItem(id, direction)
      refresh()
    } catch (reason) {
      showError(reason, 'No se pudo mover el elemento.')
    }
  }

  const handleCreateVersion = async () => {
    if (!versionForm) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      const id = await window.radioflow.schedule.createVersion({
        name: versionForm.name,
        copyFromVersionId: versionForm.copy ? (currentVersion?.id ?? null) : null
      })
      setVersionForm(null)
      setSelectedId(id)
      versions.reload()
      setNotice({ tone: 'success', message: 'Borrador creado. Ya puedes editarlo.' })
    } catch (reason) {
      showError(reason, 'No se pudo crear la parrilla.')
    } finally {
      setBusy(false)
    }
  }

  const handlePublish = async () => {
    if (!currentVersion) {
      return
    }
    if (!window.confirm(`¿Publicar "${currentVersion.name}"? La cabina usará esta versión.`)) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await window.radioflow.schedule.publishVersion(currentVersion.id)
      setSelectedId(null)
      setNotice({ tone: 'success', message: 'Parrilla publicada.' })
      refresh()
    } catch (reason) {
      showError(reason, 'No se pudo publicar la parrilla.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteVersion = async () => {
    if (!currentVersion) {
      return
    }
    if (!window.confirm(`¿Eliminar el borrador "${currentVersion.name}"?`)) {
      return
    }
    setBusy(true)
    setNotice(null)
    try {
      await window.radioflow.schedule.deleteVersion(currentVersion.id)
      setSelectedId(null)
      setNotice({ tone: 'success', message: 'Borrador eliminado.' })
      refresh()
    } catch (reason) {
      showError(reason, 'No se pudo eliminar el borrador.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="page">
      <PageHeader
        eyebrow="Programación"
        title="Parrilla"
        description="Organiza los bloques, horarios y programas de la emisora."
        actions={
          <>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={refresh}
              disabled={view.loading}
            >
              <RefreshCw size={16} />
              Actualizar
            </button>
            {isDraft ? (
              <>
                <button
                  className="btn btn--ghost"
                  type="button"
                  onClick={() => void handleDeleteVersion()}
                  disabled={busy}
                >
                  <Trash2 size={16} />
                  Eliminar borrador
                </button>
                <button
                  className="btn btn--primary"
                  type="button"
                  onClick={() => void handlePublish()}
                  disabled={busy}
                >
                  <Rocket size={16} />
                  Publicar
                </button>
              </>
            ) : (
              <button
                className="btn btn--primary"
                type="button"
                onClick={() =>
                  setVersionForm({
                    name: `Parrilla ${new Date().toLocaleDateString('es-VE')}`,
                    copy: Boolean(currentVersion)
                  })
                }
              >
                <CalendarPlus size={16} />
                Nueva parrilla
              </button>
            )}
          </>
        }
      />

      <div className="stats-grid stats-grid--three">
        <StatCard
          label="Bloques"
          value={String(stats.blocks)}
          hint={currentVersion?.name ?? 'Sin parrilla'}
          icon={LayoutGrid}
        />
        <StatCard
          label="Elementos"
          value={String(stats.items)}
          hint="Contenido programado"
          icon={CheckCircle2}
        />
        <StatCard
          label="Conflictos"
          value={String(stats.conflicts)}
          hint="Solapamientos detectados"
          icon={ShieldAlert}
        />
      </div>

      {notice ? (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.message}
        </Notice>
      ) : null}

      <Panel
        title="Vista semanal"
        subtitle={
          currentVersion
            ? `${currentVersion.name} · ${STATUS_META[currentVersion.status].label}`
            : 'Sin versión publicada'
        }
        actions={
          <label className="version-select">
            <span>Versión</span>
            <select
              value={selectedId ?? 'published'}
              onChange={(event) => {
                setSelectedId(
                  event.target.value === 'published' ? null : Number(event.target.value)
                )
              }}
            >
              <option value="published">Última publicada</option>
              {versionList.map((version) => (
                <option key={version.id} value={version.id}>
                  {STATUS_META[version.status].label} · {version.name}
                </option>
              ))}
            </select>
          </label>
        }
      >
        <div className="week-strip" aria-label="Días de la semana">
          {WEEK_DAYS.map((day, index) => (
            <button
              key={day}
              type="button"
              className={`week-strip__day ${activeDay === index + 1 ? 'week-strip__day--active' : ''}`}
              onClick={() => setActiveDay(index + 1)}
              aria-pressed={activeDay === index + 1}
            >
              <span>{day}</span>
              <strong>{weekDates[index]}</strong>
            </button>
          ))}
        </div>

        {view.error ? (
          <div className="inline-alert" role="alert">
            <AlertTriangle size={16} />
            <span>{view.error}</span>
            <button className="btn btn--ghost" type="button" onClick={refresh}>
              Reintentar
            </button>
          </div>
        ) : null}

        {isDraft ? (
          <div className="editor-toolbar">
            <span className="editor-toolbar__hint">
              Estás editando un borrador. La cabina seguirá usando la última parrilla publicada.
            </span>
            <button className="btn btn--ghost btn--small" type="button" onClick={openNewBlock}>
              <Plus size={14} />
              Agregar bloque
            </button>
          </div>
        ) : null}

        {view.loading && blocks.length === 0 ? (
          <p className="loading-line">Cargando parrilla...</p>
        ) : dayBlocks.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={`No hay bloques el ${WEEK_DAYS[activeDay - 1] ?? ''}`}
            description={
              isDraft
                ? 'Agrega un bloque para esta jornada.'
                : 'Selecciona otro día o crea un borrador para programar esta jornada.'
            }
            action={
              isDraft ? (
                <button className="btn btn--primary" type="button" onClick={openNewBlock}>
                  <Plus size={16} />
                  Agregar bloque
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="schedule-list">
            {dayBlocks.map((block) => (
              <ScheduleCard
                key={block.id}
                block={block}
                editable={Boolean(isDraft)}
                onEdit={() => openEditBlock(block)}
                onDelete={() => void handleDeleteBlock(block)}
                onAddItem={() => openAddItem(block)}
                onMoveItem={(id, direction) => void handleMoveItem(id, direction)}
                onRemoveItem={(id) => void handleRemoveItem(id)}
              />
            ))}
          </div>
        )}
      </Panel>

      <Modal
        open={blockForm !== null}
        title={blockForm?.id ? 'Editar bloque' : 'Nuevo bloque'}
        subtitle={currentVersion?.name}
        onClose={() => setBlockForm(null)}
        footer={
          <>
            <button className="btn btn--ghost" type="button" onClick={() => setBlockForm(null)}>
              Cancelar
            </button>
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => void handleSaveBlock()}
              disabled={busy}
            >
              {busy ? 'Guardando...' : 'Guardar bloque'}
            </button>
          </>
        }
      >
        {blockForm ? (
          <div className="form-grid">
            <label className="form-field form-field--wide">
              <span>Programa</span>
              <select
                value={blockForm.programId}
                onChange={(event) => setBlockForm({ ...blockForm, programId: event.target.value })}
              >
                <option value="">Sin programa</option>
                {programList.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Día</span>
              <select
                value={blockForm.dayOfWeek}
                onChange={(event) => setBlockForm({ ...blockForm, dayOfWeek: event.target.value })}
              >
                {WEEK_DAYS.map((day, index) => (
                  <option key={day} value={index + 1}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Hora de inicio</span>
              <input
                type="time"
                value={blockForm.startTime}
                onChange={(event) => setBlockForm({ ...blockForm, startTime: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Hora de fin</span>
              <input
                type="time"
                value={blockForm.endTime}
                onChange={(event) => setBlockForm({ ...blockForm, endTime: event.target.value })}
              />
            </label>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={itemBlock !== null}
        title="Agregar elemento"
        subtitle={itemBlock ? `${itemBlock.startTime}–${itemBlock.endTime}` : undefined}
        onClose={() => setItemBlock(null)}
        footer={
          <>
            <button className="btn btn--ghost" type="button" onClick={() => setItemBlock(null)}>
              Cancelar
            </button>
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => void handleAddItem()}
              disabled={busy || !itemMediaId}
            >
              {busy ? 'Agregando...' : 'Agregar'}
            </button>
          </>
        }
      >
        <label className="form-field form-field--wide">
          <span>Audio de la biblioteca</span>
          <select value={itemMediaId} onChange={(event) => setItemMediaId(event.target.value)}>
            <option value="">Selecciona un audio</option>
            {mediaList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} · {formatDuration(item.durationMs)}
                {item.status === 'faltante' ? ' (faltante)' : ''}
              </option>
            ))}
          </select>
        </label>
      </Modal>

      <Modal
        open={versionForm !== null}
        title="Nueva parrilla"
        subtitle="Se crea como borrador para que la revises antes de publicar."
        onClose={() => setVersionForm(null)}
        footer={
          <>
            <button className="btn btn--ghost" type="button" onClick={() => setVersionForm(null)}>
              Cancelar
            </button>
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => void handleCreateVersion()}
              disabled={busy}
            >
              {busy ? 'Creando...' : 'Crear borrador'}
            </button>
          </>
        }
      >
        {versionForm ? (
          <div className="form-grid">
            <label className="form-field form-field--wide">
              <span>Nombre de la parrilla</span>
              <input
                value={versionForm.name}
                onChange={(event) => setVersionForm({ ...versionForm, name: event.target.value })}
                maxLength={120}
              />
            </label>
            <label className="checkbox-field form-field--wide">
              <input
                type="checkbox"
                checked={versionForm.copy}
                onChange={(event) => setVersionForm({ ...versionForm, copy: event.target.checked })}
                disabled={!currentVersion}
              />
              <span>Copiar los bloques de la versión actual</span>
            </label>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}
