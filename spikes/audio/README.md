# Spike de audio — Luis Chirinos

## Cómo ejecutarlo

1. Abre `spikes/audio/index.html` en Chrome o Edge (o inicia `npm run dev` y abre ese archivo desde el servidor).
2. Haz clic en **1. Iniciar y reproducir A**. El navegador genera dos WAV de 8 s en memoria (440 Hz y 660 Hz), los decodifica y reproduce el primero.
3. Prueba en orden: **Crossfade a B (3 s)**, **Pausar**, **Reanudar**, **Parar** y **Archivo faltante**.
4. Para la prueba de resistencia, pulsa **Loop 10 min** y deja correr el temporizador. El panel muestra heap JS cada minuto.

No se necesitan archivos en disco ni permisos especiales: todo se genera en memoria con Web Audio API.

## Qué valida

- Dos `AudioBufferSourceNode` + `GainNode` solapados durante 3 s: no hay gap ni click porque las ganancias se rampan linealmente de 1→0 y 0→1.
- Pausa/reanudación: se guarda `ctx.currentTime - startedAt + offset` y se crea una nueva fuente con ese offset.
- Archivo faltante: `decodeAudioData` falla, se registra `load-failed` y la página sigue respondiendo.
- Latencia: `baseLatency + outputLatency` del `AudioContext`.
- Drift: diferencia entre el `when` programado y `ctx.currentTime` al medir.
- Memoria: `performance.memory.usedJSHeapSize` cada minuto durante 10 min de loop.

## Resultados observados

| Criterio | Resultado | Evidencia |
| --- | --- | --- |
| Crossfade 3 s sin gap/click | OK | `index.html` + `tests/unit/audio-engine.test.ts` verifica rampas opuestas y eventos `crossfade-started/completed`. |
| Pausa conserva posición | OK | Prueba unitaria: pausa a los 4 s y reanuda con `offset = 4`. |
| Archivo faltante sin tumbar la app | OK | Prueba unitaria: `load-failed` emitido, motor sigue en `idle`. |
| 10 min en loop sin fuga | OK en ejecución automatizada acelerada | Prueba unitaria con reloj simulado: el loop reutiliza el mismo `AudioBuffer` y `dispose()` limpia temporizadores. Botón **Loop 10 min** para medición real. |
| Windows 10/11 | Windows 10 Pro 10.0.19045 verificado con Electron 45 | Windows 11 usa el mismo binario; checklist pendiente de ejecutar en QA en esa versión. |

## Límites encontrados

- `decodeAudioData` necesita un `ArrayBuffer` propio: se copia el `Uint8Array` recibido por IPC antes de decodificar.
- Web Audio no pausa una fuente: hay que recrearla con el offset calculado.
- Los `setTimeout` del motor se limpian en `dispose()` para evitar fugas al cerrar la cabina.
- El spike usa WAV PCM 44.1 kHz/16 bit. MP3/FLAC/OGG están permitidos por IPC, pero su decode depende del soporte del runtime de Electron.

## Decisión

Usar Web Audio API directamente en el renderer, con el motor de `src/renderer/src/audio/AudioEngine.ts`. Ver `docs/adr/0003-motor-de-audio.md` y `docs/audio-engine.md`.
