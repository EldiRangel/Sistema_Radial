import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AudioEngine } from '../../src/renderer/src/audio/AudioEngine'
import type { AudioTrack } from '../../src/shared/types/audio'

interface Clock {
  now: number
}

class FakeParam {
  value = 0
  calls: Array<{ method: string; value: number; time: number }> = []

  setValueAtTime(value: number, time: number): this {
    this.value = value
    this.calls.push({ method: 'setValueAtTime', value, time })
    return this
  }

  linearRampToValueAtTime(value: number, time: number): this {
    this.value = value
    this.calls.push({ method: 'linearRampToValueAtTime', value, time })
    return this
  }
}

class FakeSource {
  buffer: AudioBuffer | null = null
  loop = false
  onended: (() => void) | null = null
  starts: Array<{ when: number; offset: number }> = []
  stopped = false
  connected: unknown[] = []

  connect(node: unknown): void {
    this.connected.push(node)
  }

  disconnect(): void {}

  start(when = 0, offset = 0): void {
    this.starts.push({ when, offset })
  }

  stop(): void {
    this.stopped = true
  }
}

class FakeGain {
  gain = new FakeParam()
  connected: unknown[] = []

  connect(node: unknown): void {
    this.connected.push(node)
  }

  disconnect(): void {}
}

class FakeContext {
  state: AudioContextState = 'running'
  destination = { destination: true }
  sources: FakeSource[] = []
  gains: FakeGain[] = []

  constructor(
    private readonly clock: Clock,
    private readonly duration = 60
  ) {}

  get currentTime(): number {
    return this.clock.now
  }

  createBufferSource(): AudioBufferSourceNode {
    const source = new FakeSource()
    this.sources.push(source)
    return source as unknown as AudioBufferSourceNode
  }

  createGain(): GainNode {
    const gain = new FakeGain()
    this.gains.push(gain)
    return gain as unknown as GainNode
  }

  decodeAudioData(): Promise<AudioBuffer> {
    return Promise.resolve({ duration: this.duration } as AudioBuffer)
  }

  resume(): Promise<void> {
    this.state = 'running'
    return Promise.resolve()
  }

  close(): Promise<void> {
    return Promise.resolve()
  }
}

const trackA: AudioTrack = {
  id: 'a',
  storageKey: 'a.wav',
  title: 'Pista A',
  durationSeconds: 60
}
const trackB: AudioTrack = {
  id: 'b',
  storageKey: 'b.wav',
  title: 'Pista B',
  durationSeconds: 60
}

const bytes = new Uint8Array([1, 2, 3, 4])

describe('AudioEngine', () => {
  let clock: Clock
  let context: FakeContext
  let engine: AudioEngine

  beforeEach(() => {
    vi.useFakeTimers()
    clock = { now: 0 }
    context = new FakeContext(clock)
    engine = new AudioEngine({
      lookaheadSeconds: 3,
      getNow: () => clock.now,
      createContext: () => context as unknown as AudioContext
    })
  })

  afterEach(() => {
    engine.dispose()
    vi.useRealTimers()
  })

  it('reproduce, pausa y reanuda conservando la posición', async () => {
    await engine.load(trackA, bytes)
    await engine.play(trackA)

    clock.now = 4
    engine.pause()
    expect(engine.getState().status).toBe('paused')
    expect(engine.getState().positionSeconds).toBeCloseTo(4)
    expect(engine.getState().currentTrackId).toBe('a')
    expect(context.sources[0]?.stopped).toBe(true)

    await engine.resume()

    expect(context.sources[1]?.starts[0]?.offset).toBeCloseTo(4)
    expect(engine.getState().status).toBe('playing')
    expect(engine.getState().currentTrackId).toBe('a')
  })

  it('pausa en la posición cero y puede reanudar', async () => {
    await engine.load(trackA, bytes)
    await engine.play(trackA)

    engine.pause()

    expect(engine.getState().status).toBe('paused')
    expect(engine.getState().positionSeconds).toBe(0)
    expect(engine.getState().currentTrackId).toBe('a')

    await engine.resume()

    expect(engine.getState().status).toBe('playing')
    expect(context.sources[1]?.starts[0]?.offset).toBe(0)
  })

  it('encola pistas y aplica crossfade con ganancias opuestas', async () => {
    const started: string[] = []
    const completed: string[] = []
    const ended: string[] = []
    engine.on('crossfade-started', (event) => started.push(event.to))
    engine.on('crossfade-completed', (event) => completed.push(event.to))
    engine.on('track-ended', (event) => ended.push(event.trackId))

    await engine.load(trackA, bytes)
    await engine.load(trackB, bytes)
    await engine.play(trackA)
    await engine.crossfadeTo(trackB, 3)

    expect(engine.getState().queue).toEqual(['a', 'b'])
    expect(engine.getState().status).toBe('crossfading')
    expect(started).toEqual(['b'])

    const outgoing = context.gains[1]
    const incoming = context.gains[2]
    expect(outgoing?.gain.calls.some((call) => call.value === 0 && call.time === 3)).toBe(true)
    expect(incoming?.gain.calls.some((call) => call.value === 0 && call.time === 0)).toBe(true)
    expect(incoming?.gain.calls.some((call) => call.value === 1 && call.time === 3)).toBe(true)

    vi.advanceTimersByTime(3000)
    expect(completed).toEqual(['b'])
    expect(ended).toEqual(['a'])
    expect(engine.getState().status).toBe('playing')

    vi.advanceTimersByTime(57_000)
    expect(ended).toEqual(['a', 'b'])
    expect(engine.getState().status).toBe('idle')
  })

  it('elige la siguiente pista de la cola de forma circular', async () => {
    await engine.load(trackA, bytes)
    await engine.load(trackB, bytes)
    await engine.play(trackA)
    await engine.next()

    expect(engine.getState().currentTrackId).toBe('b')
    expect(engine.getState().queue).toEqual(['a', 'b'])
  })

  it('emite error de archivo faltante sin tumbar el motor', async () => {
    const errors: string[] = []
    engine.on('error', (event) => errors.push(event.code))

    await engine.load(
      { id: 'missing', storageKey: 'missing.wav', title: 'Faltante', durationSeconds: 1 },
      bytes
    )
    context.decodeAudioData = () => Promise.reject(new Error('decodefailed'))

    await engine.load(
      { id: 'broken', storageKey: 'broken.wav', title: 'Roto', durationSeconds: 1 },
      bytes
    )

    expect(errors).toContain('load-failed')
    expect(engine.getState().status).toBe('idle')
    expect(engine.getState().queue).toContain('broken')
  })

  it('reinicia el loop sin recargar el buffer y libera temporizadores al disposing', async () => {
    const looping: AudioTrack = { ...trackA, loop: true }
    await engine.load(looping, bytes)
    await engine.play(looping)

    vi.advanceTimersByTime(60_000)
    await Promise.resolve()

    expect(context.sources.length).toBe(2)
    expect(context.sources[0]?.stopped).toBe(true)
    expect(context.sources[1]?.buffer).toBe(context.sources[0]?.buffer)
    engine.dispose()
    expect(engine.getState().status).toBe('idle')
    expect(engine.getState().queue).toEqual([])
  })

  it('descarta el temporizador de fin de una reproducción anterior', async () => {
    await engine.load(trackA, bytes)
    await engine.play(trackA)

    clock.now = 30
    vi.advanceTimersByTime(30_000)
    engine.stop()
    await engine.play(trackA)

    vi.advanceTimersByTime(30_000)

    expect(engine.getState().status).toBe('playing')
    expect(engine.getState().currentTrackId).toBe('a')

    vi.advanceTimersByTime(30_000)

    expect(engine.getState().status).toBe('idle')
  })

  it('detiene las dos fuentes al pausar durante un crossfade y reanuda la entrante', async () => {
    await engine.load(trackA, bytes)
    await engine.load(trackB, bytes)
    await engine.play(trackA)
    await engine.crossfadeTo(trackB)

    clock.now = 1
    engine.pause()

    expect(engine.getState().status).toBe('paused')
    expect(context.sources[0]?.stopped).toBe(true)
    expect(context.sources[1]?.stopped).toBe(true)

    await engine.resume()

    expect(context.sources[2]?.starts[0]?.offset).toBeCloseTo(1)
    expect(engine.getState().currentTrackId).toBe('b')
  })

  it('continúa la cola desde la pista pausada, no desde la primera', async () => {
    await engine.load(trackA, bytes)
    await engine.load(trackB, bytes)
    await engine.play(trackA)

    clock.now = 2
    engine.pause()
    await engine.next()

    expect(engine.getState().currentTrackId).toBe('b')
  })

  it('stop limpia la cola y evita reanudar una pista detenida', async () => {
    await engine.load(trackA, bytes)
    await engine.play(trackA)
    engine.stop()

    expect(engine.getState().queue).toEqual([])
    expect(engine.getState().status).toBe('idle')

    await engine.resume()
    expect(engine.getState().currentTrackId).toBeNull()
    expect(context.sources.length).toBe(1)
  })

  it('un one-shot no agrega la pista a la cola ni cambia la pista actual', async () => {
    await engine.load(trackA, bytes)
    await engine.play(trackA)
    engine.stop()

    await engine.playOneShot(trackA)

    expect(engine.getState().queue).toEqual([])
    expect(engine.getState().currentTrackId).toBeNull()
    expect(context.sources.length).toBe(2)
  })

  it('stopLive devuelve el estado a la pista principal que seguía sonando', async () => {
    await engine.load(trackA, bytes)
    await engine.load(trackB, bytes)
    await engine.play(trackA)
    await engine.startLive(trackB)

    expect(engine.getState().status).toBe('live')

    engine.stopLive()

    expect(engine.getState().status).toBe('playing')
    expect(engine.getState().currentTrackId).toBe('a')
  })
})
