export interface MicEngineDependencies {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>
  createContext?: () => AudioContext
}

/**
 * Micrófono en vivo para la cabina. Usa un AudioContext independiente del
 * motor musical para que el operador pueda hablar mientras suena la cola.
 */
export class MicEngine {
  private readonly dependencies: MicEngineDependencies
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private gain: GainNode | null = null
  private active = false

  constructor(dependencies: MicEngineDependencies = {}) {
    this.dependencies = dependencies
  }

  get isActive(): boolean {
    return this.active
  }

  async start(): Promise<void> {
    if (this.active) {
      return
    }
    const getUserMedia =
      this.dependencies.getUserMedia ??
      (navigator.mediaDevices
        ? navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
        : null)
    if (!getUserMedia) {
      throw new Error('Este equipo no permite acceder al micrófono.')
    }

    let stream: MediaStream | null = null
    try {
      stream = await getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      })
      const ctx =
        this.dependencies.createContext?.() ??
        new window.AudioContext({ latencyHint: 'interactive' })
      const source = ctx.createMediaStreamSource(stream)
      const gain = ctx.createGain()
      gain.gain.value = 1
      source.connect(gain)
      gain.connect(ctx.destination)
      if (ctx.state === 'suspended') {
        await ctx.resume()
      }
      this.stream = stream
      this.ctx = ctx
      this.source = source
      this.gain = gain
      this.active = true
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop())
      throw error instanceof Error ? error : new Error('No se pudo abrir el micrófono.')
    }
  }

  setGain(value: number): void {
    if (!Number.isFinite(value)) {
      return
    }
    const next = Math.min(1, Math.max(0, value))
    if (this.gain && this.ctx) {
      this.gain.gain.setValueAtTime(next, this.ctx.currentTime)
    }
  }

  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop())
    this.source?.disconnect()
    this.gain?.disconnect()
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
    }
    this.stream = null
    this.ctx = null
    this.source = null
    this.gain = null
    this.active = false
  }

  dispose(): void {
    this.stop()
  }
}
