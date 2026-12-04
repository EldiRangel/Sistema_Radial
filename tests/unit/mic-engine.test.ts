import { describe, expect, it, vi } from 'vitest'
import { MicEngine } from '../../src/renderer/src/audio/MicEngine'

class FakeTrack {
  stopped = false
  stop(): void {
    this.stopped = true
  }
}

class FakeStream {
  tracks: FakeTrack[]
  constructor(count = 1) {
    this.tracks = Array.from({ length: count }, () => new FakeTrack())
  }
  getTracks(): FakeTrack[] {
    return this.tracks
  }
}

class FakeGainNode {
  gain = {
    value: 1,
    setValueAtTime: vi.fn((value: number) => {
      this.gain.value = value
    })
  }
  connected: unknown[] = []
  connect(node: unknown): void {
    this.connected.push(node)
  }
  disconnect(): void {}
}

class FakeSourceNode {
  connected: unknown[] = []
  connect(node: unknown): void {
    this.connected.push(node)
  }
  disconnect(): void {}
}

class FakeContext {
  state: AudioContextState = 'running'
  currentTime = 0
  destination = { name: 'destination' }
  gain = new FakeGainNode()
  source = new FakeSourceNode()
  resume = vi.fn(async () => undefined)
  close = vi.fn(async () => undefined)
  createMediaStreamSource = vi.fn(() => this.source)
  createGain = vi.fn(() => this.gain)
}

describe('MicEngine', () => {
  it('abre el micrófono, conecta la ganancia y lo cierra', async () => {
    const stream = new FakeStream(2)
    const context = new FakeContext()
    const getUserMedia = vi.fn(async () => stream as unknown as MediaStream)
    const engine = new MicEngine({
      getUserMedia,
      createContext: () => context as unknown as AudioContext
    })

    await engine.start()

    expect(engine.isActive).toBe(true)
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    })
    expect(context.createMediaStreamSource).toHaveBeenCalledWith(stream)
    expect(context.source.connected).toContain(context.gain)
    expect(context.gain.connected).toContain(context.destination)

    engine.setGain(0.35)
    expect(context.gain.gain.value).toBeCloseTo(0.35)
    engine.setGain(5)
    expect(context.gain.gain.value).toBe(1)

    engine.stop()
    expect(engine.isActive).toBe(false)
    expect(stream.tracks.every((track) => track.stopped)).toBe(true)
    expect(context.close).toHaveBeenCalled()
  })

  it('propaga el error y libera el stream si falla la apertura', async () => {
    const stream = new FakeStream(1)
    const engine = new MicEngine({
      getUserMedia: async () => stream as unknown as MediaStream,
      createContext: () => {
        throw new Error('AudioContext no disponible')
      }
    })

    await expect(engine.start()).rejects.toThrow('AudioContext no disponible')
    expect(engine.isActive).toBe(false)
    expect(stream.tracks[0]?.stopped).toBe(true)
  })
})
