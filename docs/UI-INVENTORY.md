# Inventario UI — RadioFlow (Esteban Ceballos)

> Fecha: 2026-12-02.  
> Estado: shell base + 6 rutas (placeholder/mock). No incluye Cabina real (pendiente contrato audio integrado en UI).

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
| `EmptyState` | Estado vacío con icono, texto y acción opcional (botones suelen ir deshabilitados en mock). |

## Hooks (`hooks/`)

| Hook | Uso |
| --- | --- |
| `useAppInfo` | Consulta `window.radioflow.app.getInfo()` (vía IPC) y devuelve `AppInfo \| null` mientras carga o si falla. |
| `useClock` | Devuelve la hora actual y se actualiza cada segundo para el reloj del `Topbar`. |

## Cliente IPC (renderer)

- Tipado en `src/shared/types/api.ts` (`RadioFlowApi`, `AppInfo`) y `src/shared/types/audio.ts` (`AudioTrack`, `LoadAudioFileResult`, eventos).
- Canales en `src/shared/constants/index.ts` (`IPC_CHANNELS`).
- Exposición en preload: `window.radioflow` (`src/preload/index.ts`).
- Uso actual: `useAppInfo` consume `app.getInfo`. Carga de audio: `window.radioflow.audio.loadFile(storageKey)` disponible para capas superiores.

## Datos mock (estado actual)

- `src/renderer/src/mocks/library.ts`: 5 audios tipados (`MockAudioItem extends AudioTrack`), con `durationSeconds` y estado disponible/faltante.
- `src/renderer/src/mocks/schedule.ts`: bloques semanales tipados, fechas de la semana actual (`getWeekDates`) y estadísticas.
- `BibliotecaPage`: tabla mock con búsqueda por título/artista/género y filtro por estado; KPIs calculados desde los datos.
- `ParrillaPage`: franja semanal interactiva por día y listado de bloques con estado; KPIs calculados desde los datos.
- `CabinaPage`: placeholder sin motor conectado (controles deshabilitados).
- `CampanasPage`, `ReportesPage`: contenido placeholder; `ConfiguracionPage` muestra datos de la app vía IPC.

## Tests

- Unitarios (`tests/unit/`): formato, motor de audio y cálculos de los mocks.
- E2E (`tests/e2e/app.spec.ts`): abre Electron, verifica título, navegación entre todas las secciones y las interacciones mock de Biblioteca (búsqueda/filtro) y Parrilla (cambio de día).

## Pendientes (no hacer ahora)

- Cabina real con `AudioEngine` (ya existe en renderer; integrar en UI es trabajo posterior alineado a contrato).
- Conexión real a BD cuando Urdaneta entregue `schema`/migraciones.
- Importación real de archivos y lectura de metadatos.
