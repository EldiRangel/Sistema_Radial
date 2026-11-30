export interface AudioTrack {
  id: string
  storageKey: string
  title: string
  durationSeconds: number
  /** True when the track should be looped (e.g. a live pipeline bed). */
  loop?: boolean
}

export type AudioEngineStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'crossfading' | 'live'

export interface AudioEngineState {
  status: AudioEngineStatus
  currentTrackId: string | null
  positionSeconds: number
  volume: number
  queue: string[]
  liveTrackId: string | null
}

export interface TrackEvent {
  trackId: string
  timestamp: number
  positionSeconds: number
}

export type AudioErrorCode = 'load-failed' | 'not-loaded' | 'context-unavailable' | 'invalid-offset'

export interface AudioErrorEvent {
  code: AudioErrorCode
  message: string
  trackId?: string
  timestamp: number
}

export interface CrossfadeStartedEvent {
  from: string | null
  to: string
  durationSeconds: number
  startsAt: number
  timestamp: number
}

export interface CrossfadeCompletedEvent {
  from: string | null
  to: string
  durationSeconds: number
  timestamp: number
}

export interface LiveStartedEvent {
  track: string
  timestamp: number
}

export type LiveEndReason = 'stop' | 'error' | 'dispose'

export interface LiveEndedEvent {
  track: string
  reason: LiveEndReason
  timestamp: number
}

export interface AudioEngineEventMap {
  'track-started': TrackEvent
  'track-ended': TrackEvent
  'crossfade-started': CrossfadeStartedEvent
  'crossfade-completed': CrossfadeCompletedEvent
  'live-started': LiveStartedEvent
  'live-ended': LiveEndedEvent
  error: AudioErrorEvent
  'state-changed': AudioEngineState
}

export interface LoadAudioFileResult {
  data: Uint8Array
  mimeType: string
  fileName: string
}
