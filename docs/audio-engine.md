# Contrato del motor de audio (Luis Chirinos)

Este documento define lo que el resto del equipo puede esperar del motor de audio. La implementación vive en `src/renderer/src/audio/AudioEngine.ts`.

## Creación

```ts
const engine = new AudioEngine(options?: {
  lookaheadSeconds?: number; // cuándo avisar a la UI; por defecto 3
  crossfadeSeconds?: number; // duración por defecto del crossfade; 3
  getNow?: () => number;     // reloj inyectable para pruebas
});

engine.getLookaheadSeconds(); // 3 por defecto

await engine.unlock(); // se llama tras un gesto del usuario
```

El reloj inyectable permite probar el motor sin esperar en tiempo real. En la app se usa `AudioContext.currentTime`.

## Métodos

| Método | Qué hace |
| --- | --- |
| `load(track: AudioTrack): Promise<void>` | Carga y decodifica un archivo local. Guarda el `AudioBuffer`. |
| `play(track: AudioTrack, offsetSeconds = 0): Promise<void>` | Carga si hace falta y reproduce desde `offsetSeconds`. |
| `pause(): void` | Pausa conservando la posición exacta. |
| `resume(): Promise<void>` | Continúa desde la posición guardada. `await engine.unlock()` antes si viene de un gesto del usuario. |
| `stop(): void` | Detiene y limpia la cola y la reproducción en vivo. |
| `next(): Promise<void>` | Pasa al siguientetrack de la cola con crossfade cuando aplica. |
| `crossfadeTo(track: AudioTrack, durationSeconds = 3): Promise<void>` | Transiciona al track indicado con fundido de entrada y salida. |
| `playOneShot(track: AudioTrack): Promise<void>` | Reproduce un archivo una vez, sin alterar la cola ni la pista principal. |
| `startLive(track: AudioTrack): Promise<void>` | Reproduce en loop una pista en vivo (por ejemplo, un pipeline). |
| `stopLive(): void` | Detiene la pista en vivo. |
| `setVolume(value: number): void` | Volumen maestro entre 0 y 1. Aplica también a live y one-shots. |
| `getState(): AudioEngineState` | Devuelve estado, posición, track actual, volumen y cola. |
| `dispose(): void` | Cierra el contexto y libera recursos. |
| `on(event, listener)` / `off(event, listener)` | Suscripción a eventos. Devuelve una función para cancelar. |

Tipos públicos: `AudioTrack`, `AudioEngineState`, `AudioEngineEventMap`.

## Eventos

| Evento | Payload | Cuándo |
| --- | --- | --- |
| `track-started` | `TrackEvent` | Comienza un track. |
| `track-ended` | `TrackEvent` | Termina naturalmente un track. |
| `crossfade-started` | `{ from, to, durationSeconds, startsAt }` | Arranca una transición. |
| `crossfade-completed` | `{ from, to, durationSeconds }` | Termina una transición. |
| `live-started` | `{ track }` | Arranca el loop en vivo. |
| `live-ended` | `{ track, reason }` | Se detiene el loop en vivo. |
| `error` | `{ code, message, trackId?, cause? }` | Falló decode, archivo faltante o contexto no disponible. |
| `state-changed` | `AudioEngineState` | Cambió cualquier estado observable. |

Todos los eventos incluyen `timestamp` (epoch ms) para el `play_log` de Urdaneta. `reason` en `live-ended` es `stop`, `error` o `dispose`.

## Cola

- `load()` agrega el track a la cola si no estaba; no lo reproduce.
- `play()` y `crossfadeTo()` garantizan que el track esté en la cola.
- `next()` elige el siguiente track de la cola de forma circular.
- Con un solo track y `loop: true`, `next()` se repropone a sí mismo y mantiene la reproducción.

## Crossfade

- `crossfadeTo()` usa dos `GainNode`: el actual baja de 1 a 0 y el nuevo sube de 0 a 1.
- La UI debe llamar a `next()` (o `crossfadeTo()`) `getLookaheadSeconds()` antes del fin del track actual; el motor no decide cuándo cortar la pista.
- Si se pide un crossfade con una pista aún no cargada, se decodifica antes de programar los nodos; la transición no produce gaps ni clicks porque los cambios de ganancia son lineales y continuos.
- Al terminar el solapamiento se emite `track-ended` para la pista saliente y `crossfade-completed`.

## Pausa y reanudación

- Web Audio no tiene “pausa” de un `AudioBufferSourceNode`. El motor calcula `position = ctx.currentTime - startedAt + offset`, guarda esa posición y detiene la fuente.
- `resume()` crea una nueva fuente con el buffer guardado y el offset exacto.
- `getState().positionSeconds` devuelve la posición actual incluso mientras está reproduciendo o pausado.

## Live y one-shots

- `startLive()` reproduce en loop el buffer indicado con ganancia separada; `stopLive()` lo detiene sin afectar la pista principal.
- `playOneShot()` crea una fuente temporal conectada al master; no altera el track actual ni la cola.

## Errores

- Un archivo faltante o un decode fallido emiten `error` con `code = 'load-failed'` y no lanzan excepción hacia la UI. La aplicación sigue funcionando.
- Un `play()` sobre un track con load fallido emite `error` con `code = 'not-loaded'` y deja el estado en `idle` o `paused` según corresponda.
- `contextUnavailable` (por falta de soporte) emite `error` con `code = 'context-unavailable'` y el motor queda inutilizable pero la app no se cae.

## Límites del alcance actual

- No hay streaming, ni red, ni multiemisora.
- Los archivos se entregan como `Uint8Array` ya leídos por IPC; el motor no accede a `fs`.
- El motor no escribe en SQLite: emite eventos para que la capa de aplicación registre `play_log`.
- El crossfade por defecto es de 3 s y está probado con WAV PCM de 44.1 kHz en Windows 10/11.
