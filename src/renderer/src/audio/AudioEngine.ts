import type {
  AudioEngineEventMap,
  AudioEngineState,
  AudioErrorEvent,
  AudioTrack,
  CrossfadeCompletedEvent,
  CrossfadeStartedEvent,
  LiveEndedEvent,
  LiveStartedEvent,
  TrackEvent
} from '../../../shared/types/audio'

export interface AudioEngineOptions {
  /** Recomendación para la UI: cuánto antes del fin llamar a next(). */
  lookaheadSeconds?: number
  crossfadeSeconds?: number
  /** Overridable clock for unit tests. Defaults to AudioContext.currentTime. */
  getNow?: () => number
  /** Overridable context factory for unit tests / unsupported environments. */
  createContext?: () => AudioContext
}

type Listener<K extends keyof AudioEngineEventMap> = (payload: AudioEngineEventMap[K]) => void
type AnyListener = (payload: AudioEngineEventMap[keyof AudioEngineEventMap]) => void

interface PlayingSource {
  source: AudioBufferSourceNode
  gain: GainNode
  buffer: AudioBuffer
  track: AudioTrack
  startedAt: number
  offsetSeconds: number
  endTimer: ReturnType<typeof setTimeout> | null
}

interface ActiveCrossfade {
  from: PlayingSource
  to: PlayingSource
}

/**
 * Web Audio based engine for RadioFlow. It never touches the filesystem or the
 * database: tracks are supplied as decoded byte arrays by the application layer.
 */
export class AudioEngine {
  private readonly lookaheadSeconds: number
  private readonly crossfadeSeconds: number
  private readonly getNow: () => number
  private readonly createContext: () => AudioContext
  private readonly listeners = new Map<keyof AudioEngineEventMap, Set<AnyListener>>()

  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private buffers = new Map<string, AudioBuffer>()
  private tracks = new Map<string, AudioTrack>()
  private timers = new Set<ReturnType<typeof setTimeout>>()
  private queue: string[] = []
  private current: PlayingSource | null = null
  private lastTrack: AudioTrack | null = null
  private pausedPosition = 0
  private currentStatus: AudioEngineState['status'] = 'idle'
  private volume = 1
  private crossfade: ActiveCrossfade | null = null
  private liveSource: PlayingSource | null = null
  private disposed = false

  constructor(options: AudioEngineOptions = {}) {
    this.lookaheadSeconds = options.lookaheadSeconds ?? 3
    this.crossfadeSeconds = options.crossfadeSeconds ?? 3
    this.getNow = options.getNow ?? (() => this.ctx?.currentTime ?? 0)
    this.createContext = options.createContext ?? this.defaultContextFactory
  }

  /** Cuánto antes del fin debe la UI invocar next() para un crossfade sin cortes. */
  getLookaheadSeconds(): number {
    return this.lookaheadSeconds
  }

  on<K extends keyof AudioEngineEventMap>(event: K, listener: Listener<K>): () => void {
    const set = this.listeners.get(event) ?? new Set<AnyListener>()
    this.listeners.set(event, set)
    set.add(listener as AnyListener)
    return () => this.off(event, listener)
  }

  off<K extends keyof AudioEngineEventMap>(event: K, listener: Listener<K>): void {
    this.listeners.get(event)?.delete(listener as AnyListener)
  }

  /** Must be called from a user gesture (click / keypress) in the renderer. */
  async unlock(): Promise<void> {
    if (this.disposed) return
    try {
      const ctx = this.ensureContext()
      if (ctx.state === 'suspended') await ctx.resume()
    } catch {
      this.emitError('context-unavailable', 'No se pudo iniciar el audio.')
    }
  }

  async load(track: AudioTrack, data?: Uint8Array): Promise<void> {
    await this.loadTrack(track, data, true)
  }

  async play(track: AudioTrack, offsetSeconds = 0): Promise<void> {
    if (this.disposed) return
    if (!Number.isFinite(offsetSeconds) || offsetSeconds < 0) {
      this.emitError('invalid-offset', 'La posición de inicio no puede ser negativa.', track.id)
      return
    }

    const buffer = await this.loadTrack(track, undefined, true)
    if (!buffer) {
      this.emitError('not-loaded', `El archivo de "${track.title}" no está disponible.`, track.id)
      return
    }

    this.cancelCrossfade()
    this.stopCurrent()
    const source = this.startSource(track, buffer, offsetSeconds, this.volume, false)
    this.current = source
    this.lastTrack = track
    this.pausedPosition = offsetSeconds
    this.syncStatus()
    this.emit('track-started', {
      trackId: track.id,
      timestamp: Date.now(),
      positionSeconds: offsetSeconds
    })
    this.scheduleEnd(track, buffer.duration, offsetSeconds)
  }

  pause(): void {
    if (this.disposed || !this.current) return
    this.pausedPosition = this.positionOf(this.current)
    this.cancelCrossfade()
    this.stopCurrent()
    this.syncStatus()
  }

  async resume(): Promise<void> {
    if (this.disposed || !this.lastTrack || this.currentStatus !== 'paused') return
    await this.play(this.lastTrack, this.pausedPosition)
  }

  stop(): void {
    if (this.disposed) return
    this.cancelCrossfade()
    this.stopCurrent()
    this.queue = []
    this.lastTrack = null
    this.pausedPosition = 0
    this.stopLive('stop')
    this.setStatus('idle')
  }

  async next(): Promise<void> {
    if (this.disposed || this.queue.length === 0) return
    const activeTrack = this.current?.track ?? this.lastTrack
    const index = activeTrack ? this.queue.indexOf(activeTrack.id) : -1
    const nextId = this.queue[(index + 1) % this.queue.length]
    const track = this.tracks.get(nextId)
    if (!track) return
    if (activeTrack?.loop && index === this.queue.length - 1) {
      await this.play(track, 0)
      return
    }
    await this.crossfadeTo(track)
  }

  async crossfadeTo(track: AudioTrack, durationSeconds?: number): Promise<void> {
    if (this.disposed) return
    const buffer = await this.loadTrack(track, undefined, true)
    if (!buffer) {
      this.emitError('not-loaded', `El archivo de "${track.title}" no está disponible.`, track.id)
      return
    }
    if (!this.current) {
      await this.play(track, 0)
      return
    }

    this.cancelCrossfade()
    const ctx = this.ensureContext()
    const now = ctx.currentTime
    const duration = Math.max(0, durationSeconds ?? this.crossfadeSeconds)
    const from = this.current
    const endsAt = now + duration
    const to = this.startSource(track, buffer, 0, 0, false, now)
    rampGain(from.gain.gain, this.volume, 0, now, endsAt)
    rampGain(to.gain.gain, 0, this.volume, now, endsAt)

    this.crossfade = { from, to }
    this.current = to
    this.lastTrack = track
    this.pausedPosition = 0
    this.syncStatus()
    this.scheduleEnd(track, buffer.duration, 0)
    const started: CrossfadeStartedEvent = {
      from: from.track.id,
      to: track.id,
      durationSeconds: duration,
      startsAt: now,
      timestamp: Date.now()
    }
    this.emit('crossfade-started', started)

    this.schedule(() => {
      if (this.disposed || this.crossfade?.to !== to) return
      const ended: TrackEvent = {
        trackId: from.track.id,
        timestamp: Date.now(),
        positionSeconds: this.positionOf(from, endsAt)
      }
      this.emit('track-ended', ended)
      this.crossfade = null
      this.stopSource(from)
      const completed: CrossfadeCompletedEvent = {
        from: from.track.id,
        to: track.id,
        durationSeconds: duration,
        timestamp: Date.now()
      }
      this.emit('crossfade-completed', completed)
      this.syncStatus()
    }, duration * 1000)
  }

  async playOneShot(track: AudioTrack): Promise<void> {
    if (this.disposed) return
    const buffer = await this.loadTrack(track, undefined, false)
    if (!buffer) {
      this.emitError('not-loaded', `El archivo de "${track.title}" no está disponible.`, track.id)
      return
    }
    const source = this.startSource(track, buffer, 0, this.volume, false)
    source.source.onended = () => this.stopSource(source)
  }

  async startLive(track: AudioTrack): Promise<void> {
    if (this.disposed) return
    const buffer = await this.loadTrack(track, undefined, false)
    if (!buffer) {
      this.emitError('not-loaded', `El archivo de "${track.title}" no está disponible.`, track.id)
      return
    }
    this.stopLive('stop')
    this.liveSource = this.startSource(track, buffer, 0, this.volume, true)
    this.setStatus('live')
    const event: LiveStartedEvent = { track: track.id, timestamp: Date.now() }
    this.emit('live-started', event)
  }

  stopLive(reason: LiveEndedEvent['reason'] = 'stop'): void {
    if (!this.liveSource) return
    const trackId = this.liveSource.track.id
    this.stopSource(this.liveSource)
    this.liveSource = null
    this.syncStatus()
    const event: LiveEndedEvent = { track: trackId, reason, timestamp: Date.now() }
    this.emit('live-ended', event)
  }

  setVolume(value: number): void {
    if (this.disposed || !Number.isFinite(value)) return
    const nextVolume = Math.min(1, Math.max(0, value))
    if (nextVolume === this.volume) return
    this.volume = nextVolume
    if (this.ctx && this.master) {
      this.master.gain.setValueAtTime(this.volume, this.ctx.currentTime)
    }
    this.emitState()
  }

  getState(): AudioEngineState {
    return {
      status: this.currentStatus,
      currentTrackId: this.currentTrackId,
      positionSeconds: this.positionSeconds,
      volume: this.volume,
      queue: [...this.queue],
      liveTrackId: this.liveSource?.track.id ?? null
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.cancelCrossfade()
    this.stopCurrent()
    this.queue = []
    this.lastTrack = null
    this.pausedPosition = 0
    this.stopLive('dispose')
    this.timers.forEach((timer) => clearTimeout(timer))
    this.timers.clear()
    this.buffers.clear()
    this.tracks.clear()
    void this.ctx?.close()
    this.ctx = null
    this.master = null
    this.disposed = true
    this.currentStatus = 'idle'
    this.emitState()
  }

  private defaultContextFactory = (): AudioContext => {
    if (typeof window === 'undefined' || !window.AudioContext) {
      throw new Error('AudioContext no disponible')
    }
    return new window.AudioContext({ latencyHint: 'interactive' })
  }

  private ensureContext(): AudioContext {
    if (this.disposed) throw new Error('AudioEngine disposed')
    if (!this.ctx) {
      this.ctx = this.createContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.volume
      this.master.connect(this.ctx.destination)
    }
    return this.ctx
  }

  private async loadTrack(
    track: AudioTrack,
    data: Uint8Array | undefined,
    enqueue: boolean
  ): Promise<AudioBuffer | null> {
    if (this.disposed) return null
    const ctx = this.ensureContext()
    this.tracks.set(track.id, track)
    if (enqueue && !this.queue.includes(track.id)) this.queue.push(track.id)

    const cached = this.buffers.get(track.id)
    if (cached) return cached
    if (!data) return null

    this.setStatus('loading')
    try {
      const copy = new Uint8Array(data)
      const buffer = await ctx.decodeAudioData(copy.buffer as ArrayBuffer)
      if (this.disposed) return null
      this.buffers.set(track.id, buffer)
      this.syncStatus()
      return buffer
    } catch {
      if (!this.disposed) {
        this.emitError('load-failed', `No se pudo cargar "${track.title}".`, track.id)
        this.syncStatus()
      }
      return null
    }
  }

  private startSource(
    track: AudioTrack,
    buffer: AudioBuffer,
    offsetSeconds: number,
    gainValue: number,
    loop: boolean,
    when?: number
  ): PlayingSource {
    const ctx = this.ensureContext()
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    source.loop = loop
    gain.gain.value = gainValue
    source.connect(gain)
    gain.connect(this.master ?? ctx.destination)
    const startedAt = when ?? ctx.currentTime
    source.start(startedAt, Math.min(offsetSeconds, buffer.duration))
    return { source, gain, buffer, track, startedAt, offsetSeconds, endTimer: null }
  }

  private stopSource(source: PlayingSource): void {
    if (source.endTimer) {
      clearTimeout(source.endTimer)
      this.timers.delete(source.endTimer)
      source.endTimer = null
    }
    source.source.onended = null
    try {
      source.source.stop()
    } catch {
      // Source already stopped; safe to ignore.
    }
    source.source.disconnect()
    source.gain.disconnect()
  }

  private stopCurrent(): void {
    if (!this.current) return
    this.stopSource(this.current)
    this.current = null
  }

  private cancelCrossfade(): void {
    const active = this.crossfade
    this.crossfade = null
    if (active && active.from !== this.current) {
      this.stopSource(active.from)
    }
  }

  private scheduleEnd(track: AudioTrack, duration: number, offset: number): void {
    const source = this.current
    if (!source || source.track.id !== track.id) return
    const remaining = Math.max(0, duration - offset)
    source.endTimer = this.schedule(() => {
      source.endTimer = null
      if (this.disposed || this.current !== source) return
      this.current = null
      this.stopSource(source)

      const event: TrackEvent = {
        trackId: track.id,
        timestamp: Date.now(),
        positionSeconds: duration
      }
      this.emit('track-ended', event)

      if (track.loop) {
        void this.play(track, 0)
      } else {
        this.lastTrack = null
        this.pausedPosition = 0
        this.syncStatus()
      }
    }, remaining * 1000)
  }

  private schedule(callback: () => void, delayMs: number): ReturnType<typeof setTimeout> {
    const timer = setTimeout(
      () => {
        this.timers.delete(timer)
        callback()
      },
      Math.max(0, delayMs)
    )
    this.timers.add(timer)
    return timer
  }

  private positionOf(source: PlayingSource, at = this.getNow()): number {
    return Math.min(
      source.buffer.duration,
      source.offsetSeconds + Math.max(0, at - source.startedAt)
    )
  }

  private syncStatus(): void {
    let status: AudioEngineState['status']
    if (this.liveSource) status = 'live'
    else if (this.crossfade) status = 'crossfading'
    else if (this.current) status = 'playing'
    else if (this.lastTrack) status = 'paused'
    else status = 'idle'
    this.setStatus(status)
  }

  private get positionSeconds(): number {
    return this.current ? this.positionOf(this.current) : this.pausedPosition
  }

  private get currentTrackId(): string | null {
    return this.current?.track.id ?? this.lastTrack?.id ?? null
  }

  private setStatus(status: AudioEngineState['status']): void {
    if (this.currentStatus === status) return
    this.currentStatus = status
    this.emitState()
  }

  private emitState(): void {
    this.emit('state-changed', this.getState())
  }

  private emitError(code: AudioErrorEvent['code'], message: string, trackId?: string): void {
    this.emit('error', { code, message, trackId, timestamp: Date.now() })
  }

  private emit<K extends keyof AudioEngineEventMap>(
    event: K,
    payload: AudioEngineEventMap[K]
  ): void {
    this.listeners.get(event)?.forEach((listener) => listener(payload))
  }
}

function rampGain(
  param: AudioParam,
  from: number,
  to: number,
  startsAt: number,
  endsAt: number
): void {
  param.setValueAtTime(from, startsAt)
  param.linearRampToValueAtTime(to, endsAt)
}
