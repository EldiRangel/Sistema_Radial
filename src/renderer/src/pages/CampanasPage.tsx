import { AlertTriangle, AudioLines, Megaphone, Plus, RefreshCw, Users } from 'lucide-react'
import { useMemo } from 'react'
import type { CampaignStatus, CampaignSummary } from '@shared/types/domain'
import { formatShortDate } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useCampaigns } from '../hooks/useRadioFlowData'

const STATUS_META: Record<
  CampaignStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  activa: { label: 'Activa', tone: 'success' },
  programada: { label: 'Programada', tone: 'warning' },
  vencida: { label: 'Vencida', tone: 'danger' },
  inactiva: { label: 'Inactiva', tone: 'neutral' }
}

function CampaignRow({ campaign }: { campaign: CampaignSummary }) {
  return (
    <tr>
      <td>
        <div className="table-title">
          <strong>{campaign.name}</strong>
          <span>{campaign.advertiserName}</span>
        </div>
      </td>
      <td className="table-mono">
        {formatShortDate(campaign.startDate)} – {formatShortDate(campaign.endDate)}
      </td>
      <td className="table-mono">{campaign.priority}</td>
      <td>
        {campaign.media.length > 0 ? (
          <div className="table-title">
            <strong>{campaign.media.length}</strong>
            <span>{campaign.media.map((item) => item.title).join(', ')}</span>
          </div>
        ) : (
          '—'
        )}
      </td>
      <td className="table-mono">{campaign.ruleCount}</td>
      <td>
        <StatusBadge tone={STATUS_META[campaign.status].tone}>
          {STATUS_META[campaign.status].label}
        </StatusBadge>
      </td>
    </tr>
  )
}

export function CampanasPage() {
  const { data, loading, error, reload } = useCampaigns()
  const campaigns = useMemo(() => data ?? [], [data])

  const stats = useMemo(() => {
    const advertisers = new Set(campaigns.map((campaign) => campaign.advertiserName))
    return {
      advertisers: advertisers.size,
      active: campaigns.filter((campaign) => campaign.status === 'activa').length,
      media: campaigns.reduce((total, campaign) => total + campaign.media.length, 0)
    }
  }, [campaigns])

  return (
    <section className="page">
      <PageHeader
        eyebrow="Comercial"
        title="Campañas y pauta"
        description="Gestiona anunciantes, cuñas, vigencias y reglas de emisión."
        actions={
          <>
            <button className="btn btn--ghost" type="button" onClick={reload} disabled={loading}>
              <RefreshCw size={16} />
              Actualizar
            </button>
            <button className="btn btn--primary" type="button" disabled>
              <Plus size={16} />
              Nueva campaña
            </button>
          </>
        }
      />

      <div className="stats-grid stats-grid--three">
        <StatCard
          label="Anunciantes"
          value={String(stats.advertisers)}
          hint="Registrados"
          icon={Users}
        />
        <StatCard
          label="Campañas activas"
          value={String(stats.active)}
          hint="Dentro de vigencia"
          icon={Megaphone}
        />
        <StatCard
          label="Cuñas"
          value={String(stats.media)}
          hint="Asociadas a campañas"
          icon={AudioLines}
        />
      </div>

      <Panel title="Campañas" subtitle="Vigencia, prioridad y reglas de pauta">
        {error ? (
          <div className="inline-alert" role="alert">
            <AlertTriangle size={16} />
            <span>{error}</span>
            <button className="btn btn--ghost" type="button" onClick={reload}>
              Reintentar
            </button>
          </div>
        ) : null}

        {loading && campaigns.length === 0 ? (
          <p className="loading-line">Cargando campañas...</p>
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No hay campañas registradas"
            description="Cada campaña tendrá anunciante, vigencia, cuñas y reglas de pauta."
            action={
              <button className="btn btn--primary" type="button" disabled>
                <Plus size={16} />
                Crear primera campaña
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Campaña</th>
                  <th scope="col">Vigencia</th>
                  <th scope="col">Prioridad</th>
                  <th scope="col">Cuñas</th>
                  <th scope="col">Reglas</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((campaign) => (
                  <CampaignRow key={campaign.id} campaign={campaign} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </section>
  )
}
