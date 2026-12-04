import { AlertTriangle, Pencil, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import type { SettingsInput } from '@shared/types/domain'
import { Modal } from '../components/ui/Modal'
import { Notice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useAppInfo } from '../hooks/useAppInfo'
import { useSettings } from '../hooks/useRadioFlowData'

interface SettingsForm {
  stationName: string
  timezone: string
  crossfadeSeconds: string
  volumePercent: string
}

const TIMEZONES = [
  'America/Caracas',
  'America/Bogota',
  'America/Lima',
  'America/Mexico_City',
  'America/Argentina/Buenos_Aires',
  'America/Santiago',
  'UTC'
]

export function ConfiguracionPage() {
  const appInfo = useAppInfo()
  const settings = useSettings()
  const values = settings.data
  const [form, setForm] = useState<SettingsForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)

  const openEditor = () => {
    if (!values) {
      return
    }
    setNotice(null)
    setForm({
      stationName: values.stationName,
      timezone: values.timezone,
      crossfadeSeconds: String(values.crossfadeMs / 1000),
      volumePercent: String(Math.round(values.volume * 100))
    })
  }

  const handleSave = async () => {
    if (!form) {
      return
    }
    const crossfadeSeconds = Number(form.crossfadeSeconds)
    const volumePercent = Number(form.volumePercent)
    if (!Number.isFinite(crossfadeSeconds) || crossfadeSeconds < 0 || crossfadeSeconds > 10) {
      setNotice({ tone: 'error', message: 'El crossfade debe estar entre 0 y 10 segundos.' })
      return
    }
    if (!Number.isFinite(volumePercent) || volumePercent < 0 || volumePercent > 100) {
      setNotice({ tone: 'error', message: 'El volumen debe estar entre 0% y 100%.' })
      return
    }

    setSaving(true)
    setNotice(null)
    try {
      const input: SettingsInput = {
        stationName: form.stationName,
        timezone: form.timezone,
        crossfadeMs: Math.round(crossfadeSeconds * 1000),
        volume: volumePercent / 100
      }
      await window.radioflow.settings.update(input)
      setForm(null)
      setNotice({ tone: 'success', message: 'Configuración guardada en la base de datos.' })
      settings.reload()
    } catch (reason) {
      setNotice({
        tone: 'error',
        message: reason instanceof Error ? reason.message : 'No se pudo guardar la configuración.'
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <PageHeader
        eyebrow="Sistema"
        title="Configuración"
        description="Ajustes de audio, biblioteca, respaldo y aplicación."
        actions={
          <>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={settings.reload}
              disabled={settings.loading}
            >
              <RefreshCw size={16} />
              Actualizar
            </button>
            <button
              className="btn btn--primary"
              type="button"
              onClick={openEditor}
              disabled={!values}
            >
              <Pencil size={16} />
              Editar ajustes
            </button>
            <StatusBadge tone="success">SQLite local</StatusBadge>
          </>
        }
      />

      {notice ? (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.message}
        </Notice>
      ) : null}

      {settings.error ? (
        <div className="inline-alert" role="alert">
          <AlertTriangle size={16} />
          <span>{settings.error}</span>
          <button className="btn btn--ghost" type="button" onClick={settings.reload}>
            Reintentar
          </button>
        </div>
      ) : null}

      <div className="settings-grid">
        <Panel title="Audio" subtitle="Salida y transiciones">
          <div className="setting-row">
            <div>
              <strong>Emisora</strong>
              <span>Nombre configurado en la base de datos</span>
            </div>
            <span className="setting-value">{values?.stationName ?? '—'}</span>
          </div>
          <div className="setting-row">
            <div>
              <strong>Zona horaria</strong>
              <span>Se usa para interpretar la parrilla</span>
            </div>
            <span className="setting-value">{values?.timezone ?? '—'}</span>
          </div>
          <div className="setting-row">
            <div>
              <strong>Crossfade</strong>
              <span>Duración de la transición entre elementos</span>
            </div>
            <span className="setting-value">
              {values ? `${Math.round(values.crossfadeMs / 1000)} segundos` : '—'}
            </span>
          </div>
          <div className="setting-row">
            <div>
              <strong>Volumen maestro</strong>
              <span>Nivel de salida del motor de audio</span>
            </div>
            <span className="setting-value">
              {values ? `${Math.round(values.volume * 100)}%` : '—'}
            </span>
          </div>
        </Panel>

        <Panel title="Biblioteca" subtitle="Archivos y respaldo">
          <div className="setting-row">
            <div>
              <strong>Carpeta de audios</strong>
              <span>Ubicación local dentro del perfil de la app</span>
            </div>
            <StatusBadge tone="success">Gestionada</StatusBadge>
          </div>
          <div className="setting-row">
            <div>
              <strong>Respaldo automático</strong>
              <span>Copia diaria de la base de datos</span>
            </div>
            <StatusBadge tone="neutral">Desactivado</StatusBadge>
          </div>
          <div className="setting-row">
            <div>
              <strong>Migraciones</strong>
              <span>Se aplican al iniciar la aplicación</span>
            </div>
            <StatusBadge tone="success">Automáticas</StatusBadge>
          </div>
        </Panel>

        <Panel title="Aplicación" subtitle="Información del sistema">
          <div className="setting-row">
            <div>
              <strong>Versión</strong>
              <span>RadioFlow Desktop</span>
            </div>
            <span className="setting-value">{appInfo?.version ?? '0.1.0'}</span>
          </div>
          <div className="setting-row">
            <div>
              <strong>Plataforma</strong>
              <span>Entorno de ejecución</span>
            </div>
            <span className="setting-value">{appInfo?.platform ?? 'win32'}</span>
          </div>
          <div className="setting-row">
            <div>
              <strong>Modo</strong>
              <span>Desarrollo o aplicación instalada</span>
            </div>
            <span className="setting-value">
              {appInfo?.isPackaged ? 'Producción' : 'Desarrollo'}
            </span>
          </div>
        </Panel>
      </div>

      <Modal
        open={form !== null}
        title="Editar ajustes"
        subtitle="Los cambios se guardan en la base de datos local."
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
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </>
        }
      >
        {form ? (
          <div className="form-grid">
            <label className="form-field form-field--wide">
              <span>Nombre de la emisora</span>
              <input
                value={form.stationName}
                onChange={(event) => setForm({ ...form, stationName: event.target.value })}
                maxLength={100}
              />
            </label>
            <label className="form-field form-field--wide">
              <span>Zona horaria</span>
              <input
                value={form.timezone}
                onChange={(event) => setForm({ ...form, timezone: event.target.value })}
                maxLength={100}
                list="radioflow-timezone-list"
              />
              <datalist id="radioflow-timezone-list">
                {TIMEZONES.map((timezone) => (
                  <option key={timezone} value={timezone} />
                ))}
              </datalist>
            </label>
            <label className="form-field">
              <span>Crossfade (segundos)</span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={form.crossfadeSeconds}
                onChange={(event) => setForm({ ...form, crossfadeSeconds: event.target.value })}
              />
            </label>
            <label className="form-field">
              <span>Volumen maestro (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={form.volumePercent}
                onChange={(event) => setForm({ ...form, volumePercent: event.target.value })}
              />
            </label>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}
