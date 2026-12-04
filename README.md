# RadioFlow

Sistema de Gestión de Emisión Radial y Continuidad Programática.

> **Estado actual:** MVP completo — base real, IPC, seis pantallas conectadas, importación
> de archivos, edición de biblioteca/parrilla/campañas y consola de micrófono en Cabina.
>
> Electron + Vite + React + TypeScript, SQLite con Drizzle y motor de audio Web Audio.
> La aplicación inicializa la base en `<userData>/radioflow.db`, aplica migraciones, carga
> datos de demostración y permite operar la Cabina con registro de emisiones. El E2E usa
> `RADIOFLOW_USER_DATA` para trabajar sobre un perfil temporal.

## Stack definido

| Capa | Tecnología |
|---|---|
| Aplicación de escritorio | Electron |
| Interfaz | React + TypeScript + Vite |
| Audio | Web Audio API (`AudioBufferSourceNode` + `GainNode`) |
| Base de datos | SQLite + `better-sqlite3` |
| ORM / consultas | Drizzle ORM |
| Pruebas unitarias | Vitest |
| Pruebas end-to-end | Playwright |
| Instalador | electron-builder |

## Cómo ejecutar

Requisitos: Node.js >= 22, npm y Windows 10/11.

```bash
npm install
npm run dev       # abre la aplicación en modo desarrollo
npm run build     # verifica tipos y genera la build de producción
npm test          # pruebas unitarias con Vitest
npm run test:e2e  # build + prueba de humo con Playwright
```

> `better-sqlite3` es una dependencia nativa. Antes de usar la base de datos
> desde Electron hay que ejecutar `npm run rebuild`.

### Scripts disponibles

| Script | Qué hace |
|---|---|
| `npm run dev` | Aplicación en desarrollo con recarga en caliente |
| `npm run build` | Typecheck + build de main, preload y renderer |
| `npm start` | Previsualiza la build de producción |
| `npm run typecheck` | Verifica TypeScript sin emitir archivos |
| `npm run lint` | ESLint sobre todo el repositorio |
| `npm run format` | Formatea con Prettier |
| `npm test` | Pruebas unitarias y de integración |
| `npm run test:e2e` | Build + E2E con Playwright y Electron |
| `npm run db:generate` | Genera migraciones de Drizzle |
| `npm run db:migrate` | Aplica migraciones a `./data/radioflow.db` (desarrollo) |
| `npm run db:studio` | Abre Drizzle Studio |
| `npm run rebuild` | Recompila `better-sqlite3` para Electron |
| `npm run dist:win` | Genera el instalador de Windows |

## Estructura

La estructura completa, el propósito de cada carpeta y los archivos previstos están en:

- [`docs/STRUCTURE.md`](docs/STRUCTURE.md)

Resumen:

```text
src/
├─ main/       Proceso principal de Electron: base de datos, IPC, archivos y servicios.
├─ preload/    Puente seguro entre el proceso principal y la interfaz.
├─ renderer/   Aplicación React: cabina, biblioteca, parrilla, campañas y reportes.
└─ shared/     Tipos, constantes y contratos compartidos.

tests/
├─ unit/          Pruebas de lógica pura.
├─ integration/   Pruebas de base de datos y servicios.
└─ e2e/           Pruebas de la aplicación con Playwright.

docs/         Documentación, ADRs, diagramas y manuales.
drizzle/      Migraciones generadas por Drizzle Kit.
resources/    Audios de demostración, iconos y recursos del instalador.
build/        Recursos de empaquetado.
scripts/      Scripts de apoyo (seed, generación de audios, etc.).
```

## Equipo

| Persona | Rol |
|---|---|
| Eldi Rangel | Líder de producto, análisis y QA |
| Luis Urdaneta | Arquitectura de datos y UX de cabina |
| Luis Chirinos | Tech lead de audio/backend |
| Esteban Ceballos | Frontend, integración y automatización de pruebas |

## Documentos de trabajo

- [Plan de liderazgo y alcance MVP](Plan_RadioFlow_Liderazgo.md)
- [Asignación de tareas y requerimientos del MVP](docs/TAREAS_EQUIPO.md)
- [Encargos exactos por persona](docs/ENCARGOS.md)
- [Guía de contribución](CONTRIBUTING.md)
- [Estructura detallada](docs/STRUCTURE.md)

## Funcionalidad entregada

- **Biblioteca:** importación real de WAV/MP3/OGG/FLAC/M4A con lectura de metadatos,
  detección de duplicados por hash, edición de cues/fades, eliminación protegida y archivos
  almacenados en `<userData>/media` con claves relativas.
- **Parrilla:** versiones publicadas y borradores, creación con copia, edición de bloques,
  alta/baja/orden de elementos, validación de solapamientos y publicación.
- **Campañas:** anunciantes, vigencias, prioridad, cuñas asociadas y reglas de pauta.
- **Reportes:** bitácora de `play_log`, incidencias resolubles y exportación CSV.
- **Configuración:** edición de emisora, zona horaria, crossfade y volumen maestro.
- **Cabina:** cola del día desde la parrilla publicada más los audios disponibles de la
  biblioteca que no estén en la parrilla de hoy (los recién importados aparecen al final),
  reproducción, pausa, detener, anterior/siguiente, progreso, volumen, micrófono en vivo con
  ganancia y registro de cada emisión en `play_log`.

## Próximos pasos

1. Respaldo automático y restauración de la base desde Configuración.
2. Programación automática de cuñas según reglas y prioridad.
3. Historial avanzado y filtros por fecha en Reportes.
4. Empaquetado firmado e instalador para la entrega final.

## Nota sobre documentos locales

Los archivos `.docx` y las capturas personales no se versionan en este repositorio. El plan de trabajo está disponible en Markdown para que todo el equipo lo pueda leer y comentar.
