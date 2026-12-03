# Inventario UI — RadioFlow (Esteban Ceballos)

> Fecha: 2026-12-03.
> Estado: seis rutas conectadas a la base SQLite real, Cabina funcional con `AudioEngine`
> y registro de emisiones en `play_log`.

## Stack y convenciones

- React + TypeScript + React Router (`HashRouter`), CSS puro con variables (`src/renderer/src/styles/globals.css`).
- Componentes funcionales; nombres en PascalCase en archivos `.tsx`.
- Iconos: `lucide-react`.
- Idioma de UI: español.

## Rutas

| Ruta | Archivo | Pantalla |
| --- | --- | --- |
| `/` | `src/renderer/src/App.tsx` | Redirige a `/cabina` |
| `/cabina` | `src/renderer/src/pages/CabinaPage.tsx` | Cabina de emisión |
| `/biblioteca` | `src/renderer/src/pages/BibliotecaPage.tsx` | Biblioteca multimedia |
| `/parrilla` | `src/renderer/src/pages/ParrillaPage.tsx` | Parrilla |
| `/campanas` | `src/renderer/src/pages/CampanasPage.tsx` | Campañas y pauta |
| `/reportes` | `src/renderer/src/pages/ReportesPage.tsx` | Reportes |
| `/configuracion` | `src/renderer/src/pages/ConfiguracionPage.tsx` | Configuración |
| `*` | `src/renderer/src/pages/NotFoundPage.tsx` | Página no encontrada |

## Layout

- `components/layout/AppLayout.tsx`: contenedor principal; incluye `Sidebar` y `Topbar`; renderiza `<Outlet />`.
- `components/layout/Sidebar.tsx`: navegación lateral (rutas y etiquetas).
- `components/layout/Topbar.tsx`: barra superior con fecha, reloj y estado de emisión.

## Componentes UI reutilizables (`components/ui/`)

| Componente | Uso |
| --- | --- |
| `PageHeader` | Encabezado de página (eyebrow, título, descripción, acciones). |
| `Panel` | Tarjeta/sección con título, subtítulo opcional y cuerpo. |
| `StatCard` | KPI/resumen con icono, valor y texto de apoyo. |
| `StatusBadge` | Etiqueta de estado (texto corto, tono visual). |
| `EmptyState` | Estado vacío con icono, texto y acción opcional. |

## Hooks (`hooks/`)

| Hook | Uso |
| --- | --- |
| `useAppInfo` | Consulta `window.radioflow.app.getInfo()` vía IPC. |
| `useClock` | Hora actual actualizada cada segundo para el `Topbar`. |
| `useApiResource` | Carga asíncrona genérica con `data`, `loading`, `error` y `reload()`. |
| `useRadioFlowData` | Hooks de dominio: `useMediaLibrary`, `usePublishedSchedule`, `useCampaigns`, `useReportSummary`, `useSettings`. |

## Datos reales (estado actual)

- `BibliotecaPage`: lista `media` desde SQLite; búsqueda por título/artista/género, filtros por
  tipo y estado, KPIs, estado de error y recarga. Los audios se generan en `<userData>/media`.
- `ParrillaPage`: última parrilla publicada; franja semanal interactiva, bloques reales,
  elementos por bloque, faltantes y conteo de solapamientos por día.
- `CampanasPage`: anunciantes, campañas, vigencia, prioridad, cuñas y número de reglas;
  estado calculado (activa, programada, vencida, inactiva).
- `ReportesPage`: emisiones, cuñas, incidencias abiertas, cumplimiento, bitácora de `play_log`
  y exportación CSV.
- `ConfiguracionPage`: ajustes reales (`station_name`, `timezone`, `crossfade_ms`, `volume`),
  información de la app y estado de la base local.
- `CabinaPage`: cola del día desde la parrilla publicada, reproducción con `AudioEngine`,
  pausa/reanudación, detener, anterior/siguiente, progreso, volumen maestro y bitácora de
  la sesión. Cada emisión se registra con `window.radioflow.play.log`.

## Cliente IPC (renderer)

- Tipado en `src/shared/types/api.ts` (`RadioFlowApi`, `AppInfo`), `src/shared/types/domain.ts`
  (biblioteca, parrilla, campañas, reportes, ajustes) y `src/shared/types/audio.ts`
  (`AudioTrack`, `LoadAudioFileResult`, eventos).
- Canales en `src/shared/constants/index.ts` (`IPC_CHANNELS`).
- Exposición en preload: `window.radioflow` (`src/preload/index.ts`).
- Namespaces usados: `app`, `audio`, `library`, `schedule`, `campaigns`, `reports`,
  `settings` y `play`.

## Tests

- Unitarios (`tests/unit/`): formato, motor de audio y utilidades de semana/solapamientos.
- Integración (`tests/integration/db.test.ts`): migraciones, seed idempotente, consultas,
  archivos de medios y registro de emisiones.
- E2E (`tests/e2e/app.spec.ts`): abre Electron con `RADIOFLOW_USER_DATA` temporal, navega por
  las seis secciones con datos reales y reproduce/pausa/detiene un elemento de la cola.

## Pendientes (versión siguiente)

- Importación real de archivos y edición de metadatos/cues desde la UI.
- CRUD de biblioteca, parrilla, campañas y reglas (hoy son vistas de solo lectura).
- Consola de micrófono y modo en vivo.
- Respaldo automático y restauración desde Configuración.
