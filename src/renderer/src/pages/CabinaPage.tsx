import {
  AlertTriangle,
  CalendarDays,
  ClipboardList,
  Clock3,
  Disc3,
  ListMusic,
  Mic,
  Pause,
  Play,
  RefreshCw,
  SkipBack,
  SkipForward,
  Square,
  Volume2
} from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { AudioEngineState, AudioTrack } from '@shared/types/audio'
import type { PlayStatus } from '@shared/types/domain'
import { formatDateTime, formatDuration } from '@shared/utils/format'
import { AudioEngine } from '../audio/AudioEngine'
import { MicEngine } from '../audio/MicEngine'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatCard } from '../components/ui/StatCard'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useLibrary, usePublishedSchedule, useSettings } from '../hooks/useRadioFlowData'
import { buildEmissionQueue } from '../lib/emission-queue'
import type { QueueEntry } from '../lib/emission-queue'
import { getIsoDayOfWeek, WEEK_DAY_LABELS } from '../lib/week'

interface SessionLogEntry {
  id: string
  title: string
  status: PlayStatus
  at: number
}

const INITIAL_ENGINE_STATE: AudioEngineState = {
  status: 'idle',
  currentTrackId: null,
  positionSeconds: 0,
  volume: 0.8,
  queue: [],
  liveTrackId: null
}

const ENGINE_STATUS_META: Record<
  AudioEngineState['status'],
  { label: string; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'accent' }
> = {
  idle: { label: 'Detenido', tone: 'neutral' },
  loading: { label: 'Cargando', tone: 'warning' },
  playing: { label: 'Al aire', tone: 'success' },
  paused: { label: 'Pausado', tone: 'warning' },
  crossfading: { label: 'Transición', tone: 'accent' },
  live: { label: 'En vivo', tone: 'danger' }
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

export function CabinaPage() {
  const schedule = usePublishedSchedule()
  const library = useLibrary()
  const settings = useSettings()
  const [activeDay] = useState(() => getIsoDayOfWeek())
  const [engineState, setEngineState] = useState<AudioEngineState>(INITIAL_ENGINE_STATE)
  const [currentEntry, setCurrentEntry] = useState<QueueEntry | null>(null)
  const [positionSeconds, setPositionSeconds] = useState(0)
  const [volumeOverride, setVolumeOverride] = useState<number | null>(null)
  const [audioError, setAudioError] = useState<string | null>(null)
  const [sessionLogs, setSessionLogs] = useState<SessionLogEntry[]>([])
  const [micActive, setMicActive] = useState(false)
  const [micBusy, setMicBusy] = useState(false)
  const [micGain, setMicGain] = useState(1)
  const [micError, setMicError] = useState<string | null>(null)

  const engineRef = useRef<AudioEngine | null>(null)
  const micRef = useRef<MicEngine | null>(null)
  const actionsRef = useRef<{
    playFrom: (index: number) => void
    togglePause: () => void
    stop: () => void
    next: () => void
  } | null>(null)
  const queueRef = useRef<QueueEntry[]>([])
  const currentEntryRef = useRef<QueueEntry | null>(null)
  const playStartsRef = useRef(new Map<string, { entry: QueueEntry; startedAt: number }>())
  const advanceTimerRef = useRef<number | null>(null)
  const advancingRef = useRef(false)

  const todayBlocks = useMemo(
    () => (schedule.data?.blocks ?? []).filter((block) => block.dayOfWeek === activeDay),
    [schedule.data, activeDay]
  )

  const emissionQueue = useMemo(
    () => buildEmissionQueue(todayBlocks, library.data ?? []),
    [todayBlocks, library.data]
  )
  const queue = emissionQueue.entries
  const libraryCount = emissionQueue.libraryCount

  const missingCount = useMemo(
    () =>
      todayBlocks.reduce(
        (total, block) => total + block.items.filter((item) => item.status === 'faltante').length,
        0
      ),
    [todayBlocks]
  )

  const queueDuration = useMemo(
    () => queue.reduce((total, entry) => total + entry.item.durationMs, 0),
    [queue]
  )

  const volume = volumeOverride ?? settings.data?.volume ?? 0.8

  const currentIndex = currentEntry
    ? queue.findIndex((entry) => entry.trackId === currentEntry.trackId)
    : -1
  const currentDuration = currentEntry?.item.durationMs ?? 0
  const progress =
    currentDuration > 0 ? Math.min(100, (positionSeconds * 1000 * 100) / currentDuration) : 0
  const remainingSeconds = Math.max(0, currentDuration / 1000 - positionSeconds)

  useEffect(() => {
    queueRef.current = queue
  }, [queue])

  useEffect(() => {
    const engine = new AudioEngine({ crossfadeSeconds: 3 })
    engineRef.current = engine

    const clearAdvanceTimer = () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current)
        advanceTimerRef.current = null
      }
    }

    const logPlay = async (
      entry: QueueEntry,
      startedAt: number,
      playedSeconds: number,
      status: PlayStatus,
      reason: string | null
    ) => {
      try {
        await window.radioflow.play.log({
          mediaId: entry.item.mediaId,
          blockId: entry.blockId,
          startedAt,
          endedAt: Date.now(),
          durationMs: Math.max(0, Math.round(playedSeconds * 1000)),
          status,
          reason
        })
        setSessionLogs((logs) =>
          [
            {
              id: `${entry.trackId}-${Date.now()}`,
              title: entry.item.title,
              status,
              at: Date.now()
            },
            ...logs
          ].slice(0, 8)
        )
      } catch {
        // La emisión no se interrumpe si falla el registro.
      }
    }

    const playEntry = async (entry: QueueEntry, crossfade: boolean) => {
      try {
        setAudioError(null)
        await engine.unlock()
        const file = await window.radioflow.audio.loadFile(entry.item.storageKey)
        const track: AudioTrack = {
          id: entry.trackId,
          storageKey: entry.item.storageKey,
          title: entry.item.title,
          durationSeconds: entry.item.durationMs / 1000
        }
        await engine.load(track, file.data)

        clearAdvanceTimer()
        currentEntryRef.current = entry
        setCurrentEntry(entry)
        playStartsRef.current.set(entry.trackId, { entry, startedAt: Date.now() })

        if (crossfade && engine.getState().currentTrackId) {
          await engine.crossfadeTo(track)
        } else {
          await engine.play(track, 0)
        }
        setPositionSeconds(0)
        scheduleAdvance(entry, 0)
      } catch (error) {
        setAudioError(
          error instanceof Error ? error.message : 'No se pudo reproducir el elemento seleccionado.'
        )
      }
    }

    const advance = async (fromTrackId: string, crossfade: boolean) => {
      if (advancingRef.current) {
        return
      }
      const entries = queueRef.current
      if (entries.length === 0) {
        return
      }
      const index = entries.findIndex((entry) => entry.trackId === fromTrackId)
      const nextEntry = entries[(index + 1 + entries.length) % entries.length]
      if (!nextEntry) {
        return
      }
      advancingRef.current = true
      try {
        await playEntry(nextEntry, crossfade)
      } finally {
        advancingRef.current = false
      }
    }

    const scheduleAdvance = (entry: QueueEntry, offsetSeconds: number) => {
      clearAdvanceTimer()
      const remaining = entry.item.durationMs / 1000 - offsetSeconds - 3
      if (remaining <= 0.25) {
        return
      }
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null
        void advance(entry.trackId, true)
      }, remaining * 1000)
    }

    const stop = () => {
      clearAdvanceTimer()
      const entry = currentEntryRef.current
      const started = entry ? playStartsRef.current.get(entry.trackId) : undefined
      if (entry && started) {
        const played = engine.getState().positionSeconds
        void logPlay(
          entry,
          started.startedAt,
          played,
          played >= entry.item.durationMs / 1000 - 1 ? 'completo' : 'parcial',
          'Detenido por el operador'
        )
        playStartsRef.current.delete(entry.trackId)
      }
      engine.stop()
      currentEntryRef.current = null
      setCurrentEntry(null)
      setPositionSeconds(0)
    }

    const togglePause = () => {
      const status = engine.getState().status
      if (status === 'playing' || status === 'crossfading') {
        engine.pause()
        clearAdvanceTimer()
        setPositionSeconds(engine.getState().positionSeconds)
      } else if (status === 'paused') {
        void engine.unlock().then(() => engine.resume())
        const entry = currentEntryRef.current
        if (entry) {
          scheduleAdvance(entry, engine.getState().positionSeconds)
        }
      }
    }

    const next = () => {
      const entry = currentEntryRef.current
      if (!entry) {
        const first = queueRef.current[0]
        if (first) {
          void playEntry(first, false)
        }
        return
      }
      clearAdvanceTimer()
      void advance(entry.trackId, true)
    }

    const playFrom = (index: number) => {
      const entry = queueRef.current[index]
      if (entry) {
        clearAdvanceTimer()
        void playEntry(entry, false)
      }
    }

    actionsRef.current = { playFrom, togglePause, stop, next }

    const unsubscribeState = engine.on('state-changed', (state) => {
      setEngineState(state)
    })
    const unsubscribeStarted = engine.on('track-started', (event) => {
      setPositionSeconds(event.positionSeconds)
    })
    const unsubscribeEnded = engine.on('track-ended', (event) => {
      const started = playStartsRef.current.get(event.trackId)
      if (started) {
        const status: PlayStatus =
          event.positionSeconds >= started.entry.item.durationMs / 1000 - 1 ? 'completo' : 'parcial'
        void logPlay(
          started.entry,
          started.startedAt,
          event.positionSeconds,
          status,
          status === 'parcial' ? 'Finalizó antes de tiempo' : null
        )
        playStartsRef.current.delete(event.trackId)
      }

      if (currentEntryRef.current?.trackId === event.trackId) {
        currentEntryRef.current = null
        setCurrentEntry(null)
        if (!advancingRef.current) {
          void advance(event.trackId, false)
        }
      }
    })
    const unsubscribeError = engine.on('error', (event) => {
      setAudioError(event.message)
    })

    const positionTimer = window.setInterval(() => {
      setPositionSeconds(engine.getState().positionSeconds)
    }, 250)

    return () => {
      clearAdvanceTimer()
      window.clearInterval(positionTimer)
      unsubscribeState()
      unsubscribeStarted()
      unsubscribeEnded()
      unsubscribeError()
      engine.dispose()
      micRef.current?.dispose()
      micRef.current = null
      engineRef.current = null
      actionsRef.current = null
    }
    // El motor se crea una sola vez; la cola y el estado se leen por refs.
  }, [])

  useEffect(() => {
    engineRef.current?.setVolume(volume)
  }, [volume])

  useEffect(() => {
    micRef.current?.setGain(micGain)
  }, [micGain])

  useEffect(() => {
    return () => {
      micRef.current?.dispose()
    }
  }, [])

  const statusMeta = ENGINE_STATUS_META[engineState.status]
  const isPlaying = engineState.status === 'playing' || engineState.status === 'crossfading'
  const canPlay = queue.length > 0 && !isPlaying && engineState.status !== 'loading'

  const handlePlay = () => {
    if (!actionsRef.current) {
      return
    }
    if (engineState.status === 'paused') {
      actionsRef.current.togglePause()
      return
    }
    actionsRef.current.playFrom(currentIndex >= 0 ? currentIndex : 0)
  }

  const handlePrevious = () => {
    if (!actionsRef.current || queue.length === 0) {
      return
    }
    const previousIndex = currentIndex > 0 ? currentIndex - 1 : queue.length - 1
    actionsRef.current.playFrom(previousIndex)
  }

  const toggleMic = async () => {
    const mic = micRef.current ?? new MicEngine()
    micRef.current = mic
    if (micActive) {
      mic.stop()
      setMicActive(false)
      setMicError(null)
      return
    }
    setMicBusy(true)
    setMicError(null)
    try {
      await mic.start()
      mic.setGain(micGain)
      setMicActive(true)
    } catch (reason) {
      mic.stop()
      setMicError(reason instanceof Error ? reason.message : 'No se pudo activar el micrófono.')
    } finally {
      setMicBusy(false)
    }
  }

  const loadError = schedule.error ?? library.error ?? settings.error

  return (
    <section className="page">
      <PageHeader
        eyebrow="Operación"
        title="Cabina de emisión"
        description="Controla la continuidad, la cola y los eventos de alta prioridad."
        actions={
          <>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => {
                schedule.reload()
                library.reload()
              }}
              disabled={schedule.loading || library.loading}
            >
              <RefreshCw size={16} />
              Actualizar
            </button>
            <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
          </>
        }
      />

      <div className="stats-grid stats-grid--three">
        <StatCard
          label="Elementos en cola"
          value={String(queue.length)}
          hint={
            libraryCount > 0
              ? `${WEEK_DAY_LABELS[activeDay - 1] ?? 'Hoy'} · ${libraryCount} de biblioteca`
              : (WEEK_DAY_LABELS[activeDay - 1] ?? 'Hoy')
          }
          icon={ListMusic}
        />
        <StatCard
          label="Duración de la cola"
          value={formatDuration(queueDuration)}
          hint="Contenido disponible hoy"
          icon={Clock3}
        />
        <StatCard
          label="Bloques de hoy"
          value={String(todayBlocks.length)}
          hint={
            missingCount > 0 ? `${missingCount} elementos faltantes` : 'Todos los archivos listos'
          }
          icon={CalendarDays}
        />
      </div>

      {loadError || audioError || micError ? (
        <div className="inline-alert" role="alert">
          <AlertTriangle size={16} />
          <span>{micError ?? audioError ?? loadError}</span>
        </div>
      ) : null}

      <div className="booth-grid">
        <Panel
          title="Ahora al aire"
          subtitle="Reproductor principal"
          actions={<StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>}
        >
          <div className="now-playing">
            <div className="now-playing__cover">
              <Disc3 size={42} strokeWidth={1.4} />
            </div>
            <div className="now-playing__info">
              <span className="eyebrow">
                {currentEntry ? currentEntry.programName : 'Elemento actual'}
              </span>
              <h3>{currentEntry?.item.title ?? 'Sin elemento en reproducción'}</h3>
              <p>
                {currentEntry
                  ? `${currentEntry.item.artist ?? 'Sin artista'} · ${
                      currentEntry.blockStart
                        ? `${currentEntry.blockStart}–${currentEntry.blockEnd}`
                        : 'Biblioteca'
                    }`
                  : 'Inicia la emisión para recorrer la cola de hoy.'}
              </p>
            </div>
          </div>

          <div
            className="progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="time-row">
            <span>{formatDuration(positionSeconds * 1000)}</span>
            <span>-{formatDuration(remainingSeconds * 1000)}</span>
          </div>

          <div className="transport" aria-label="Controles de reproducción">
            <button
              className="icon-button"
              type="button"
              onClick={handlePrevious}
              disabled={queue.length === 0}
              aria-label="Anterior"
            >
              <SkipBack size={19} />
            </button>
            <button
              className="icon-button icon-button--primary"
              type="button"
              onClick={handlePlay}
              disabled={!canPlay && engineState.status !== 'paused'}
              aria-label="Reproducir"
            >
              <Play size={20} />
            </button>
            <button
              className="icon-button"
              type="button"
              onClick={() => actionsRef.current?.togglePause()}
              disabled={!isPlaying}
              aria-label="Pausar"
            >
              <Pause size={19} />
            </button>
            <button
              className="icon-button"
              type="button"
              onClick={() => actionsRef.current?.stop()}
              disabled={engineState.status === 'idle'}
              aria-label="Detener"
            >
              <Square size={18} />
            </button>
            <button
              className="icon-button"
              type="button"
              onClick={() => actionsRef.current?.next()}
              disabled={queue.length === 0}
              aria-label="Siguiente"
            >
              <SkipForward size={19} />
            </button>
          </div>

          <div className="live-strip">
            <label className="volume-control">
              <Volume2 size={16} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(event) => setVolumeOverride(Number(event.target.value))}
                aria-label="Volumen maestro"
              />
              <span>{Math.round(volume * 100)}%</span>
            </label>
            <label className="volume-control">
              <Mic size={16} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={micGain}
                onChange={(event) => setMicGain(Number(event.target.value))}
                aria-label="Ganancia del micrófono"
              />
              <span>{Math.round(micGain * 100)}%</span>
            </label>
            <button
              className={`live-button ${micActive ? 'live-button--active' : ''}`}
              type="button"
              onClick={() => void toggleMic()}
              disabled={micBusy}
            >
              <Mic size={17} />
              {micBusy ? 'ACTIVANDO...' : micActive ? 'MIC ENCENDIDO' : 'EN VIVO'}
            </button>
          </div>
          <p className="live-note">
            El botón EN VIVO activa el micrófono del equipo. La mezcla se escucha por la salida
            principal.
          </p>
        </Panel>

        <Panel
          title="Cola de emisión"
          subtitle="Parrilla de hoy y biblioteca disponible"
          actions={<StatusBadge tone="neutral">{queue.length} elementos</StatusBadge>}
        >
          {(schedule.loading || library.loading) && queue.length === 0 ? (
            <p className="loading-line">Cargando cola...</p>
          ) : queue.length === 0 ? (
            <EmptyState
              icon={ListMusic}
              title="La cola está vacía"
              description="No hay elementos disponibles en la parrilla publicada ni en la biblioteca."
            />
          ) : (
            <>
              <div className="queue-list">
                {queue.map((entry, index) => (
                  <Fragment key={entry.trackId}>
                    {index === emissionQueue.scheduledCount && libraryCount > 0 ? (
                      <p className="queue-group-label">
                        Biblioteca disponible · {libraryCount} audio(s)
                      </p>
                    ) : null}
                    <button
                      type="button"
                      className={`queue-item ${
                        currentEntry?.trackId === entry.trackId ? 'queue-item--active' : ''
                      } ${entry.origin === 'biblioteca' ? 'queue-item--library' : ''}`}
                      onClick={() => actionsRef.current?.playFrom(index)}
                    >
                      <span className="queue-item__index">{index + 1}</span>
                      <span className="queue-item__info">
                        <strong>{entry.item.title}</strong>
                        <span>
                          {entry.programName} · {entry.blockStart ?? 'sin programar'}
                        </span>
                      </span>
                      <span className="queue-item__duration">
                        {formatDuration(entry.item.durationMs)}
                      </span>
                      {currentEntry?.trackId === entry.trackId ? (
                        <StatusBadge tone="success">Al aire</StatusBadge>
                      ) : null}
                    </button>
                  </Fragment>
                ))}
              </div>
              {libraryCount > 0 ? (
                <p className="queue-note">
                  Los audios de la biblioteca que no están en la parrilla de hoy se agregan al final
                  de la cola.
                </p>
              ) : null}
              {missingCount > 0 ? (
                <p className="queue-note">
                  {missingCount} elementos sin archivo se omiten de la cola.
                </p>
              ) : null}
            </>
          )}
        </Panel>
      </div>

      <Panel title="Bitácora de la sesión" subtitle="Emisiones registradas desde esta cabina">
        {sessionLogs.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Todavía no hay eventos en esta sesión"
            description="Cada reproducción quedará registrada aquí y en la base de datos."
          />
        ) : (
          <ul className="session-log">
            {sessionLogs.map((log) => (
              <li key={log.id}>
                <div>
                  <strong>{log.title}</strong>
                  <span>{formatDateTime(log.at)}</span>
                </div>
                <StatusBadge tone={PLAY_STATUS_META[log.status].tone}>
                  {PLAY_STATUS_META[log.status].label}
                </StatusBadge>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </section>
  )
}
