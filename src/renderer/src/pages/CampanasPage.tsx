import {
  AlertTriangle,
  AudioLines,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type {
  CampaignInput,
  CampaignStatus,
  CampaignSummary,
  MediaItem,
  MediaType
} from '@shared/types/domain'
import { formatShortDate } from '@shared/utils/format'
import { EmptyState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { Notice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useAdvertisers, useCampaigns, useLibrary } from '../hooks/useRadioFlowData'
import { WEEK_DAYS } from '../lib/week'

const STATUS_META: Record<
  CampaignStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  activa: { label: 'Activa', tone: 'success' },
  programada: { label: 'Programada', tone: 'warning' },
  vencida: { label: 'Vencida', tone: 'danger' },
  inactiva: { label: 'Inactiva', tone: 'neutral' }
}

const TYPE_LABELS: Record<MediaType, string> = {
  cancion: 'Canción',
  jingle: 'Jingle',
  cuna: 'Cuña',
  promo: 'Promo',
  noticia: 'Noticia'
}

interface CampaignFormState {
  id?: number
  advertiserId: string
  advertiserName: string
  advertiserContact: string
  name: string
  startDate: string
  endDate: string
  priority: string
  active: boolean
  mediaIds: number[]
  days: number[]
  startTime: string
  endTime: string
  maxPerHour: string
  maxPerDay: string
  minSeparation: string
}

function dateInput(epochMs: number): string {
  const date = new Date(epochMs)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function fromDateInput(value: string, endOfDay: boolean): number {
  return new Date(`${value}T${endOfDay ? '23:59:59' : '00:00:00'}`).getTime()
}

function defaultForm(): CampaignFormState {
  const today = new Date()
  const end = new Date(today)
  end.setDate(end.getDate() + 30)
  return {
    advertiserId: '',
    advertiserName: '',
    advertiserContact: '',
    name: '',
    startDate: dateInput(today.getTime()),
    endDate: dateInput(end.getTime()),
    priority: '5',
    active: true,
    mediaIds: [],
    days: [1, 2, 3, 4, 5],
    startTime: '06:00',
    endTime: '22:00',
    maxPerHour: '2',
    maxPerDay: '12',
    minSeparation: '30'
  }
}

function CampaignRow({
  campaign,
  onEdit,
  onDelete
}: {
  campaign: CampaignSummary
  onEdit: () => void
  onDelete: () => void
}) {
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
      <td>
        <div className="row-actions">
          <button
            className="icon-button icon-button--small"
            type="button"
            onClick={onEdit}
            aria-label={`Editar ${campaign.name}`}
            title="Editar"
          >
            <Pencil size={15} />
          </button>
          <button
            className="icon-button icon-button--small icon-button--danger"
            type="button"
            onClick={onDelete}
            aria-label={`Eliminar ${campaign.name}`}
            title="Eliminar"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </td>
    </tr>
  )
}

export function CampanasPage() {
  const campaignsResource = useCampaigns()
  const advertisersResource = useAdvertisers()
  const library = useLibrary()
  const campaigns = useMemo(() => campaignsResource.data ?? [], [campaignsResource.data])
  const advertisers = useMemo(() => advertisersResource.data ?? [], [advertisersResource.data])
  const media = useMemo(() => library.data ?? [], [library.data])
  const [form, setForm] = useState<CampaignFormState | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  const stats = useMemo(() => {
    const advertiserCount = new Set(campaigns.map((campaign) => campaign.advertiserName))
    return {
      advertisers: advertiserCount.size,
      active: campaigns.filter((campaign) => campaign.status === 'activa').length,
      media: campaigns.reduce((total, campaign) => total + campaign.media.length, 0)
    }
  }, [campaigns])

  const refresh = () => {
    campaignsResource.reload()
    advertisersResource.reload()
  }

  const openNew = () => {
    setForm(defaultForm())
    setNotice(null)
  }

  const openEdit = (campaign: CampaignSummary) => {
    const rule = campaign.rule
    setForm({
      id: campaign.id,
      advertiserId: String(campaign.advertiserId),
      advertiserName: '',
      advertiserContact: '',
      name: campaign.name,
      startDate: dateInput(campaign.startDate),
      endDate: dateInput(campaign.endDate),
      priority: String(campaign.priority),
      active: campaign.active,
      mediaIds: campaign.media.map((item) => item.id),
      days: rule ? rule.daysOfWeek.split(',').map(Number) : [1, 2, 3, 4, 5],
      startTime: rule?.startTime ?? '06:00',
      endTime: rule?.endTime ?? '22:00',
      maxPerHour: String(rule?.maxPerHour ?? 2),
      maxPerDay: String(rule?.maxPerDay ?? 12),
      minSeparation: String(rule?.minSeparationMinutes ?? 30)
    })
    setNotice(null)
  }

  const toggleMedia = (id: number) => {
    if (!form) {
      return
    }
    setForm({
      ...form,
      mediaIds: form.mediaIds.includes(id)
        ? form.mediaIds.filter((mediaId) => mediaId !== id)
        : [...form.mediaIds, id]
    })
  }

  const toggleDay = (day: number) => {
    if (!form) {
      return
    }
    setForm({
      ...form,
      days: form.days.includes(day)
        ? form.days.filter((value) => value !== day)
        : [...form.days, day].sort((a, b) => a - b)
    })
  }

  const handleSave = async () => {
    if (!form) {
      return
    }
    if (form.days.length === 0) {
      setNotice({ tone: 'error', message: 'Selecciona al menos un día de pauta.' })
      return
    }
    setSaving(true)
    setNotice(null)
    try {
      const input: CampaignInput = {
        id: form.id,
        advertiserId: form.advertiserId ? Number(form.advertiserId) : undefined,
        advertiserName: form.advertiserId ? undefined : form.advertiserName,
        advertiserContact: form.advertiserContact || null,
        name: form.name,
        startDate: fromDateInput(form.startDate, false),
        endDate: fromDateInput(form.endDate, true),
        priority: Number(form.priority),
        active: form.active,
        mediaIds: form.mediaIds,
        rule: {
          daysOfWeek: form.days.join(','),
          startTime: form.startTime,
          endTime: form.endTime,
          maxPerHour: Number(form.maxPerHour),
          maxPerDay: Number(form.maxPerDay),
          minSeparationMinutes: Number(form.minSeparation)
        }
      }
      await window.radioflow.campaigns.save(input)
      setForm(null)
      setNotice({ tone: 'success', message: 'Campaña guardada.' })
      refresh()
    } catch (reason) {
      setNotice({
        tone: 'error',
        message: reason instanceof Error ? reason.message : 'No se pudo guardar la campaña.'
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (campaign: CampaignSummary) => {
    if (!window.confirm(`¿Eliminar la campaña "${campaign.name}"?`)) {
      return
    }
    setNotice(null)
    try {
      await window.radioflow.campaigns.remove(campaign.id)
      setNotice({ tone: 'success', message: 'Campaña eliminada.' })
      refresh()
    } catch (reason) {
      setNotice({
        tone: 'error',
        message: reason instanceof Error ? reason.message : 'No se pudo eliminar la campaña.'
      })
    }
  }

  return (
    <section className="page">
      <PageHeader
        eyebrow="Comercial"
        title="Campañas y pauta"
        description="Gestiona anunciantes, cuñas, vigencias y reglas de emisión."
        actions={
          <>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={refresh}
              disabled={campaignsResource.loading}
            >
              <RefreshCw size={16} />
              Actualizar
            </button>
            <button className="btn btn--primary" type="button" onClick={openNew}>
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

      {notice ? (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.message}
        </Notice>
      ) : null}

      <Panel title="Campañas" subtitle="Vigencia, prioridad y reglas de pauta">
        {campaignsResource.error ? (
          <div className="inline-alert" role="alert">
            <AlertTriangle size={16} />
            <span>{campaignsResource.error}</span>
            <button className="btn btn--ghost" type="button" onClick={refresh}>
              Reintentar
            </button>
          </div>
        ) : null}

        {campaignsResource.loading && campaigns.length === 0 ? (
          <p className="loading-line">Cargando campañas...</p>
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No hay campañas registradas"
            description="Cada campaña tendrá anunciante, vigencia, cuñas y reglas de pauta."
            action={
              <button className="btn btn--primary" type="button" onClick={openNew}>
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
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((campaign) => (
                  <CampaignRow
                    key={campaign.id}
                    campaign={campaign}
                    onEdit={() => openEdit(campaign)}
                    onDelete={() => void handleDelete(campaign)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        open={form !== null}
        title={form?.id ? 'Editar campaña' : 'Nueva campaña'}
        subtitle="Define anunciante, vigencia, cuñas y regla de pauta."
        size="lg"
        onClose={() => setForm(null)}
        footer={
          <>
            <button className="btn btn--ghost" type="button" onClick={() => setForm(null)}>
              Cancelar
            </button>
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving ? 'Guardando...' : 'Guardar campaña'}
            </button>
          </>
        }
      >
        {form ? (
          <div className="form-grid">
            <label className="form-field form-field--wide">
              <span>Nombre de la campaña</span>
              <input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                maxLength={160}
              />
            </label>

            <label className="form-field">
              <span>Anunciante</span>
              <select
                value={form.advertiserId}
                onChange={(event) => setForm({ ...form, advertiserId: event.target.value })}
              >
                <option value="">Nuevo anunciante</option>
                {advertisers.map((advertiser) => (
                  <option key={advertiser.id} value={advertiser.id}>
                    {advertiser.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Contacto</span>
              <input
                value={form.advertiserContact}
                onChange={(event) => setForm({ ...form, advertiserContact: event.target.value })}
                placeholder="correo o teléfono"
                maxLength={200}
                disabled={Boolean(form.advertiserId)}
              />
            </label>

            {!form.advertiserId ? (
              <label className="form-field form-field--wide">
                <span>Nombre del nuevo anunciante</span>
                <input
                  value={form.advertiserName}
                  onChange={(event) => setForm({ ...form, advertiserName: event.target.value })}
                  maxLength={120}
                />
              </label>
            ) : null}

            <label className="form-field">
              <span>Inicio de vigencia</span>
              <input
                type="date"
                value={form.startDate}
                onChange={(event) => setForm({ ...form, startDate: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Fin de vigencia</span>
              <input
                type="date"
                value={form.endDate}
                onChange={(event) => setForm({ ...form, endDate: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Prioridad</span>
              <input
                type="number"
                min={0}
                max={1000}
                value={form.priority}
                onChange={(event) => setForm({ ...form, priority: event.target.value })}
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(event) => setForm({ ...form, active: event.target.checked })}
              />
              <span>Campaña habilitada</span>
            </label>

            <div className="form-field form-field--wide">
              <span>Cuñas de la campaña</span>
              <div className="checkbox-grid">
                {media.length === 0 ? (
                  <p className="form-hint">No hay audios en la biblioteca.</p>
                ) : (
                  media.map((item: MediaItem) => (
                    <label key={item.id} className="checkbox-field">
                      <input
                        type="checkbox"
                        checked={form.mediaIds.includes(item.id)}
                        onChange={() => toggleMedia(item.id)}
                      />
                      <span>
                        {item.title} <em>· {TYPE_LABELS[item.type]}</em>
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="form-field form-field--wide">
              <span>Días de pauta</span>
              <div className="checkbox-grid checkbox-grid--days">
                {WEEK_DAYS.map((day, index) => (
                  <label key={day} className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={form.days.includes(index + 1)}
                      onChange={() => toggleDay(index + 1)}
                    />
                    <span>{day}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="form-field">
              <span>Franja desde</span>
              <input
                type="time"
                value={form.startTime}
                onChange={(event) => setForm({ ...form, startTime: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Franja hasta</span>
              <input
                type="time"
                value={form.endTime}
                onChange={(event) => setForm({ ...form, endTime: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Máximo por hora (0 = sin límite)</span>
              <input
                type="number"
                min={0}
                max={1000}
                value={form.maxPerHour}
                onChange={(event) => setForm({ ...form, maxPerHour: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Máximo por día (0 = sin límite)</span>
              <input
                type="number"
                min={0}
                max={1000}
                value={form.maxPerDay}
                onChange={(event) => setForm({ ...form, maxPerDay: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Separación mínima (minutos)</span>
              <input
                type="number"
                min={0}
                max={1440}
                value={form.minSeparation}
                onChange={(event) => setForm({ ...form, minSeparation: event.target.value })}
              />
            </label>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}
