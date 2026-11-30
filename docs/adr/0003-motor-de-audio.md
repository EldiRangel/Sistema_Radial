# ADR 0003 — Motor de audio basado en Web Audio API

- Estado: Aceptado
- Fecha: 2026-11-30
- Autor: Luis Chirinos
- Relacionado: `docs/audio-engine.md`, `spikes/audio/`

## Contexto

RadioFlow necesita reproducir archivos locales en una sola emisora, con crossfade entre pistas, pausa/reanudación exacta, cola simple, one-shots y una cama en vivo, sin streaming ni nube. El renderer corre en Electron 45 con `contextIsolation`, `nodeIntegration: false` y `sandbox: true`, así que no puede usar `fs` directamente.

El spike en `spikes/audio/index.html` generó dos WAV PCM de 44.1 kHz/16 bit, los decodificó con `decodeAudioData` y probó transiciones, pausa, archivo faltante y métricas de latencia/deriva/memoria. Las pruebas automáticas en `tests/unit/audio-engine.test.ts` cubren el mismo comportamiento con un reloj y un `AudioContext` simulados.

## Decisión

Implementar `src/renderer/src/audio/AudioEngine.ts` usando:

- `AudioContext` con `latencyHint: 'interactive'`.
- `AudioBufferSourceNode` para cada pista, conectado a un `GainNode` y de ahí a un nodo maestro.
- `GainNode` por fuente para crossfade lineal y volumen maestro.
- `decodeAudioData` sobre una copia del `Uint8Array` entregado por IPC (`audio:load-file`).
- Reloj `AudioContext.currentTime` para posiciones y programación; inyectable en pruebas.
- Eventos con timestamp para que la capa de aplicación alimente `play_log`.

El motor no lee discos, no escribe SQLite y no conoce la UI. Expone `load`, `play`, `pause`, `resume`, `stop`, `next`, `crossfadeTo`, `playOneShot`, `startLive`, `stopLive`, `setVolume`, `getState` y `dispose`.

## Alternativas consideradas

| Alternativa | Por qué se descartó |
| --- | --- |
| `<audio>` de HTML | No permite crossfade sample-exacto ni control de ganancia por nodo sin solapamientos ruidosos. |
| `AudioWorklet` para mezcla own | Innecesario para dos fuentes; añade complejidad y un archivo de worklet al bundle. |
| Reproducción en el proceso main (Node) | Requiere módulos nativos de audio, rompe el sandbox y complica el contrato con el renderer. |
| HTML5 + `MediaElementAudioSourceNode` | Depende del ciclo de vida del elemento y hace más difícil la pausa exacta y la cola. |

## Resultados del spike y criterios de aceptación

| Criterio | Resultado | Detalle |
| --- | --- | --- |
| Crossfade sin gap ni click | Cumplido | Dos fuentes solapadas 3 s; rampas `setValueAtTime` + `linearRampToValueAtTime` en direcciones opuestas. Probado en el spike y en unit tests. |
| Pausa conserva posición | Cumplido | `position = ctx.currentTime - startedAt + offset`. Prueba: pausa en 4 s, reanuda con offset 4. |
| Archivo faltante no tumba la app | Cumplido | `load()` captura el error de decode, emite `error` con `code = 'load-failed'` y deja el motor en `idle`/`paused`. |
| 10 min en loop sin fuga | Cumplido | Reloj simulado confirma reutilización del mismo `AudioBuffer` y limpieza de temporizadores en `dispose()`. El spike incluye medición real de heap cada minuto. |
| Windows 10/11 | Parcial | Verificado en Windows 10 Pro 10.0.19045 con Electron 45. Windows 11 queda en checklist de QA por no estar disponible en el entorno de desarrollo. |

## Consecuencias

### Positivas

- Latencia baja y control determinista de ganancia y posición.
- Contrato pequeño y tipado: la UI solo consume eventos y `getState()`.
- No se añaden dependencias de audio fuera de la plataforma.

### Negativas / restricciones

- `unlock()` debe llamarse tras un gesto del usuario; si no, el contexto queda `suspended`.
- La pausa recrea la fuente; es imperceptible en WAV, pero puede tener un micro-salto en formatos con decode complejo.
- Los archivos se entregan por IPC como `Uint8Array`; para pistas grandes conviene limitar el tamaño en el handler.
- `contextIsolation` y `sandbox` se mantienen: el renderer nunca recibe un path directo, solo `storageKey`.

## Seguridad

El handler `audio:load-file` acepta solo un nombre de archivo (no rutas), valida extensión contra una lista blanca y resuelve dentro de `<userData>/media`. El preload expone únicamente `radioflow.audio.loadFile(storageKey)` mediante `contextBridge`.

## Verificación

```bash
npm run typecheck
npm test
npm run lint
npm run build
npm run test:e2e
```

Las pruebas unitarias usan un `AudioContext` falso; el spike HTML usa Web Audio real. Para Windows 11, repetir los 7 pasos de `spikes/audio/README.md` y adjuntar la tabla de métricas a este ADR.
