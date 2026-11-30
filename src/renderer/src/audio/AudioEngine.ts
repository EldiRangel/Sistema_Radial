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

interface PlayingSource {
  source: AudioBufferSourceNode
  gain: GainNode
  buffer: AudioBuffer
  track: AudioTrack
  startedAt: number
  offsetSeconds: number
}

interface ScheduledCrossfade {
  from: PlayingSource | null
  to: PlayingSource
  startsAt: number
  endsAt: number
  durationSeconds: number
  fromTrackId: string | null
  toTrackId: string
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
  private readonly listeners: {
    [K in keyof AudioEngineEventMap]?: Set<Listener<K>>
  } = {}

  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private buffers = new Map<string, AudioBuffer>()
  private tracks = new Map<string, AudioTrack>()
  private failedLoads = new Set<string>()
  private timers = new Set<ReturnType<typeof setTimeout>>()
  private queue: string[] = []
  private current: PlayingSource | null = null
  private lastTrack: AudioTrack | null = null
  private pausedPosition = 0
  private currentStatus: AudioEngineState['status'] = 'idle'
  private volume = 1
  private crossfade: ScheduledCrossfade | null = null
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
    const set = (this.listeners[event] ??= new Set() as never)
    ;(set as Set<Listener<K>>).add(listener)
    return () => this.off(event, listener)
  }

  off<K extends keyof AudioEngineEventMap>(event: K, listener: Listener<K>): void {
    this.listeners[event]?.delete(listener as never)
  }

  /** Must be called from a user gesture (click / keypress) in the renderer. */
  async unlock(): Promise<void> {
    if (this.disposed) return
    try {
      const ctx = this.ensureContext()
      if (ctx.state === 'suspended') await ctx.resume()
    } catch (error) {
      this.emitError({
        code: 'context-unavailable',
        message: 'No se pudo iniciar el audio.',
        timestamp: Date.now()
      })
      throw error
    }
  }

  async load(track: AudioTrack, data?: Uint8Array): Promise<void> {
    if (this.disposed) return
    const ctx = this.ensureContext()
    this.tracks.set(track.id, track)
    if (!this.queue.includes(track.id)) this.queue.push(track.id)
    if (this.buffers.has(track.id) || !data) return
    this.setStatus('loading')
    try {
      const copy = new Uint8Array(data)
      const buffer = await ctx.decodeAudioData(copy.buffer as ArrayBuffer)
      this.buffers.set(track.id, buffer)
      this.failedLoads.delete(track.id)
      this.restoreStatusAfterLoad()
    } catch {
      this.failedLoads.add(track.id)
      this.emitError({
        code: 'load-failed',
        message: `No se pudo cargar "${track.title}".`,
        trackId: track.id,
        timestamp: Date.now()
      })
      this.restoreStatusAfterLoad()
    }
  }

  async play(track: AudioTrack, offsetSeconds = 0): Promise<void> {
    if (this.disposed) return
    if (offsetSeconds < 0) {
      this.emitError({
        code: 'invalid-offset',
        message: 'La posición de inicio no puede ser negativa.',
        trackId: track.id,
        timestamp: Date.now()
      })
      return
    }
    this.stopCurrent()
    this.clearCrossfade()
    await this.load(track)
    const buffer = this.buffers.get(track.id)
    if (!buffer && !this.failedLoads.has(track.id)) {
      this.emitError({
        code: 'not-loaded',
        message: `El archivo de "${track.title}" no está disponible.`,
        trackId: track.id,
        timestamp: Date.now()
      })
      return
    }
    if (!buffer) return
    const source = this.startSource(track, buffer, offsetSeconds, this.volume, false)
    this.current = source
    this.lastTrack = track
    this.pausedPosition = offsetSeconds
    this.setStatus('playing')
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
    this.clearCrossfade()
    this.stopSource(this.current)
    this.current = null
    this.setStatus('paused')
  }

  async resume(): Promise<void> {
    if (this.disposed || !this.lastTrack) return
    if (this.currentStatus === 'playing' || this.currentStatus === 'crossfading') return
    await this.play(this.lastTrack, this.pausedPosition)
  }

  stop(): void {
    if (this.disposed) return
    this.stopCurrent()
    this.clearCrossfade()
    this.stopLive()
    this.pausedPosition = 0
    this.setStatus('idle')
  }

  async next(): Promise<void> {
    if (this.disposed || this.queue.length === 0) return
    const index = this.currentTrackId ? this.queue.indexOf(this.currentTrackId) : -1
    const nextId = this.queue[(index + 1) % this.queue.length]
    const track = this.tracks.get(nextId)
    if (!track) return
    if (index === this.queue.length - 1 && this.currentTrack?.loop) {
      await this.play(track, 0)
      return
    }
    await this.crossfadeTo(track, this.crossfadeSeconds)
  }

  async crossfadeTo(track: AudioTrack, durationSeconds = 3): Promise<void> {
    if (this.disposed) return
    const ctx = this.ensureContext()
    await this.load(track)
    const buffer = this.buffers.get(track.id)
    if (!buffer && !this.failedLoads.has(track.id)) {
      this.emitError({
        code: 'not-loaded',
        message: `El archivo de "${track.title}" no está disponible.`,
        trackId: track.id,
        timestamp: Date.now()
      })
      return
    }
    if (!buffer) return
    if (!this.current) {
      await this.play(track, 0)
      return
    }

    const now = ctx.currentTime
    const from = this.current
    const startsAt = now
    const endsAt = now + Math.max(0, durationSeconds)
    const to = this.startSource(track, buffer, 0, 0, false, startsAt)
    rampGain(from.gain.gain, this.volume, 0, startsAt, endsAt)
    rampGain(to.gain.gain, 0, this.volume, startsAt, endsAt)

    this.crossfade = {
      from,
      to,
      startsAt,
      endsAt,
      durationSeconds,
      fromTrackId: from.track.id,
      toTrackId: track.id
    }
    this.current = to
    this.setStatus('crossfading')
    const started: CrossfadeStartedEvent = {
      from: from.track.id,
      to: track.id,
      durationSeconds,
      startsAt,
      timestamp: Date.now()
    }
    this.emit('crossfade-started', started)

    const timeoutMs = Math.max(0, endsAt - now) * 1000
    this.schedule(() => {
      if (this.disposed || this.crossfade?.to !== to) return
      const ended: TrackEvent = {
        trackId: from.track.id,
        timestamp: Date.now(),
        positionSeconds: this.bufferDuration(from)
      }
      this.emit('track-ended', ended)
      this.stopSource(from)
      this.crossfade = null
      const completed: CrossfadeCompletedEvent = {
        from: from.track.id,
        to: track.id,
        durationSeconds,
        timestamp: Date.now()
      }
      this.emit('crossfade-completed', completed)
      this.setStatus('playing')
    }, timeoutMs)
  }

  async playOneShot(track: AudioTrack): Promise<void> {
    if (this.disposed) return
    await this.load(track)
    const buffer = this.buffers.get(track.id)
    if (!buffer && !this.failedLoads.has(track.id)) {
      this.emitError({
        code: 'not-loaded',
        message: `El archivo de "${track.title}" no está disponible.`,
        trackId: track.id,
        timestamp: Date.now()
      })
      return
    }
    if (!buffer) return
    const source = this.startSource(track, buffer, 0, this.volume, false)
    source.source.onended = () => this.stopSource(source)
  }

  async startLive(track: AudioTrack): Promise<void> {
    if (this.disposed) return
    await this.load(track)
    const buffer = this.buffers.get(track.id)
    if (!buffer && !this.failedLoads.has(track.id)) {
      this.emitError({
        code: 'not-loaded',
        message: `El archivo de "${track.title}" no está disponible.`,
        trackId: track.id,
        timestamp: Date.now()
      })
      return
    }
    if (!buffer) return
    this.stopLive()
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
    if (this.currentStatus === 'live') this.setStatus('idle')
    const event: LiveEndedEvent = { track: trackId, reason, timestamp: Date.now() }
    this.emit('live-ended', event)
  }

  setVolume(value: number): void {
    if (this.disposed) return
    this.volume = Math.min(1, Math.max(0, value))
    const ctx = this.ensureContext()
    this.master?.gain.setValueAtTime(this.volume, ctx.currentTime)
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
    this.stopLive('dispose')
    this.stopCurrent()
    this.clearCrossfade()
    this.timers.forEach((timer) => clearTimeout(timer))
    this.timers.clear()
    this.buffers.clear()
    this.tracks.clear()
    this.queue = []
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
    source.loop = loop || Boolean(track.loop)
    gain.gain.value = gainValue
    source.connect(gain)
    gain.connect(this.master ?? ctx.destination)
    const startedAt = when ?? ctx.currentTime
    source.start(startedAt, Math.min(offsetSeconds, buffer.duration))
    return { source, gain, buffer, track, startedAt, offsetSeconds }
  }

  private stopSource(source: PlayingSource): void {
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

  private clearCrossfade(): void {
    this.crossfade = null
  }

  private scheduleEnd(track: AudioTrack, duration: number, offset: number): void {
    const remaining = Math.max(0, duration - offset)
    this.schedule(() => {
      if (this.disposed || this.current?.track.id !== track.id) return
      const event: TrackEvent = {
        trackId: track.id,
        timestamp: Date.now(),
        positionSeconds: duration
      }
      this.emit('track-ended', event)
      this.current = null
      if (track.loop) {
        void this.play(track, 0)
      } else {
        this.setStatus('idle')
      }
    }, remaining * 1000)
  }

  private schedule(callback: () => void, delayMs: number): void {
    const timer = setTimeout(
      () => {
        this.timers.delete(timer)
        callback()
      },
      Math.max(0, delayMs)
    )
    this.timers.add(timer)
  }

  private positionOf(source: PlayingSource): number {
    return Math.min(
      this.bufferDuration(source),
      source.offsetSeconds + Math.max(0, this.getNow() - source.startedAt)
    )
  }

  private bufferDuration(source: PlayingSource): number {
    return source.buffer.duration
  }

  private get positionSeconds(): number {
    return this.current ? this.positionOf(this.current) : this.pausedPosition
  }

  private get currentTrack(): AudioTrack | null {
    return this.current?.track ?? null
  }

  private get currentTrackId(): string | null {
    return this.current?.track.id ?? null
  }

  private restoreStatusAfterLoad(): void {
    if (this.disposed) return
    if (this.liveSource) this.currentStatus = 'live'
    else if (this.crossfade) this.currentStatus = 'crossfading'
    else if (this.current) this.currentStatus = 'playing'
    else if (this.pausedPosition > 0) this.currentStatus = 'paused'
    else this.currentStatus = 'idle'
    this.emitState()
  }

  private setStatus(status: AudioEngineState['status']): void {
    if (this.currentStatus === status) return
    this.currentStatus = status
    this.emitState()
  }

  private emitState(): void {
    this.emit('state-changed', this.getState())
  }

  private emitError(event: AudioErrorEvent): void {
    this.emit('error', event)
  }

  private emit<K extends keyof AudioEngineEventMap>(
    event: K,
    payload: AudioEngineEventMap[K]
  ): void {
    this.listeners[event]?.forEach((listener) => {
      ;(listener as Listener<K>)(payload)
    })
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
