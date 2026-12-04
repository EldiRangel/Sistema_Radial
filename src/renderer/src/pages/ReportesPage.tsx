import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileDown,
  Megaphone,
  Radio,
  RefreshCw
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type {
  IncidentSeverity,
  MediaType,
  PlayStatus,
  ReportPlay,
  ReportSummary
} from '@shared/types/domain'
import { formatDateTime, formatDuration } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { Notice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useReportSummary } from '../hooks/useRadioFlowData'

const TYPE_LABELS: Record<MediaType, string> = {
  cancion: 'Canción',
  jingle: 'Jingle',
  cuna: 'Cuña',
  promo: 'Promo',
  noticia: 'Noticia'
}

const PLAY_STATUS_META: Record<
  PlayStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  completo: { label: 'Completo', tone: 'success' },
  parcial: { label: 'Parcial', tone: 'warning' },
  saltado: { label: 'Saltado', tone: 'neutral' },
  error: { label: 'Error', tone: 'danger' }
}

const SEVERITY_META: Record<
  IncidentSeverity,
  { label: string; tone: 'warning' | 'danger' | 'neutral' }
> = {
  leve: { label: 'Leve', tone: 'neutral' },
  media: { label: 'Media', tone: 'warning' },
  grave: { label: 'Grave', tone: 'danger' }
}

function downloadCsv(plays: ReportPlay[]) {
  const header = ['Elemento', 'Tipo', 'Inicio', 'Duración', 'Estado', 'Motivo']
  const rows = plays.map((play) => [
    play.mediaTitle,
    TYPE_LABELS[play.mediaType],
    formatDateTime(play.startedAt),
    play.durationMs ? formatDuration(play.durationMs) : '',
    PLAY_STATUS_META[play.status].label,
    play.reason ?? ''
  ])
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'radioflow-emisiones.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function ReportTable({ summary }: { summary: ReportSummary }) {
  if (summary.recentPlays.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="Todavía no hay emisiones registradas"
        description="Cuando el motor de audio registre emisiones, aquí aparecerá el detalle."
      />
    )
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Elemento</th>
            <th scope="col">Tipo</th>
            <th scope="col">Inicio</th>
            <th scope="col">Duración</th>
            <th scope="col">Estado</th>
            <th scope="col">Motivo</th>
          </tr>
        </thead>
        <tbody>
          {summary.recentPlays.map((play) => (
            <tr key={play.id}>
              <td>
                <strong>{play.mediaTitle}</strong>
              </td>
              <td>{TYPE_LABELS[play.mediaType]}</td>
              <td className="table-mono">{formatDateTime(play.startedAt)}</td>
              <td className="table-mono">
                {play.durationMs ? formatDuration(play.durationMs) : '—'}
              </td>
              <td>
                <StatusBadge tone={PLAY_STATUS_META[play.status].tone}>
                  {PLAY_STATUS_META[play.status].label}
                </StatusBadge>
              </td>
              <td>{play.reason ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function IncidentsPanel({
  summary,
  onResolve,
  resolvingId
}: {
  summary: ReportSummary
  onResolve: (id: number) => void
  resolvingId: number | null
}) {
  return (
    <Panel title="Incidencias" subtitle="Eventos que requieren seguimiento">
      {summary.incidents.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Sin incidencias"
          description="No se han registrado errores ni cortes en la operación."
        />
      ) : (
        <ul className="incident-list">
          {summary.incidents.map((incident) => (
            <li key={incident.id} className="incident-item">
              <div className="incident-item__head">
                <StatusBadge tone={SEVERITY_META[incident.severity].tone}>
                  {SEVERITY_META[incident.severity].label}
                </StatusBadge>
                <span className="table-mono">{formatDateTime(incident.createdAt)}</span>
              </div>
              <p>{incident.message}</p>
              <div className="incident-item__footer">
                <span className={incident.resolvedAt ? 'incident-item__resolved' : ''}>
                  {incident.resolvedAt ? 'Resuelta' : 'Abierta'}
                </span>
                {incident.resolvedAt ? null : (
                  <button
                    className="btn btn--ghost btn--small"
                    type="button"
                    onClick={() => onResolve(incident.id)}
                    disabled={resolvingId === incident.id}
                  >
                    <CheckCircle2 size={14} />
                    {resolvingId === incident.id ? 'Marcando...' : 'Marcar resuelta'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function ReportesPage() {
  const { data, loading, error, reload } = useReportSummary()
  const [resolvingId, setResolvingId] = useState<number | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  const handleResolve = async (id: number) => {
    setResolvingId(id)
    setNotice(null)
    try {
      await window.radioflow.reports.resolveIncident(id)
      setNotice({ tone: 'success', message: 'Incidencia marcada como resuelta.' })
      reload()
    } catch (reason) {
      setNotice({
        tone: 'error',
        message: reason instanceof Error ? reason.message : 'No se pudo resolver la incidencia.'
      })
    } finally {
      setResolvingId(null)
    }
  }

  const summary = useMemo<ReportSummary>(
    () =>
      data ?? {
        emissions: 0,
        adsPlayed: 0,
        openIncidents: 0,
        compliance: 0,
        recentPlays: [],
        incidents: []
      },
    [data]
  )

  return (
    <section className="page">
      <PageHeader
        eyebrow="Auditoría"
        title="Reportes"
        description="Consulta lo emitido, el cumplimiento comercial y las incidencias."
        actions={
          <>
            <button className="btn btn--ghost" type="button" onClick={reload} disabled={loading}>
              <RefreshCw size={16} />
              Actualizar
            </button>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => downloadCsv(summary.recentPlays)}
              disabled={summary.recentPlays.length === 0}
            >
              <FileDown size={16} />
              Exportar CSV
            </button>
          </>
        }
      />

      <div className="stats-grid">
        <StatCard
          label="Emisiones"
          value={String(summary.emissions)}
          hint="Elementos registrados"
          icon={Radio}
        />
        <StatCard
          label="Cuñas emitidas"
          value={String(summary.adsPlayed)}
          hint="Cumplimiento comercial"
          icon={Megaphone}
        />
        <StatCard
          label="Incidencias abiertas"
          value={String(summary.openIncidents)}
          hint="Requieren seguimiento"
          icon={AlertTriangle}
        />
        <StatCard
          label="Cumplimiento"
          value={`${summary.compliance}%`}
          hint="Emisiones completas"
          icon={CheckCircle2}
        />
      </div>

      {notice ? (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.message}
        </Notice>
      ) : null}

      {error ? (
        <div className="inline-alert" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
          <button className="btn btn--ghost" type="button" onClick={reload}>
            Reintentar
          </button>
        </div>
      ) : null}

      <div className="report-grid">
        <Panel title="Bitácora de emisión" subtitle="Lo programado vs. lo emitido">
          {loading && summary.recentPlays.length === 0 ? (
            <p className="loading-line">Cargando reportes...</p>
          ) : (
            <ReportTable summary={summary} />
          )}
        </Panel>
        <IncidentsPanel
          summary={summary}
          onResolve={(id) => void handleResolve(id)}
          resolvingId={resolvingId}
        />
      </div>
    </section>
  )
}
