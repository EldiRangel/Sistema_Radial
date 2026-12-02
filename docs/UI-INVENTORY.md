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
- `components/layout/Topbar.tsx`: barra superior (marca/estado según implementación actual).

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
| `useAppInfo` | Lee `window.radioflow.app.getInfo()` (vía IPC) y expone estado de carga/error. |
| `useClock` | Reloj/fecha en UI (según implementación). |

## Cliente IPC (renderer)

- Tipado en `src/shared/types/api.ts` (`RadioFlowApi`, `AppInfo`, `LoadAudioFileResult`).
- Canales en `src/shared/constants/index.ts` (`IPC_CHANNELS`).
- Exposición en preload: `window.radioflow` (`src/preload/index.ts`).
- Uso actual: `useAppInfo` consume `app.getInfo`. Carga de audio: `window.radioflow.audio.loadFile(storageKey)` disponible para capas superiores.

## Datos mock (estado actual)

- `BibliotecaPage`: KPIs en cero y `EmptyState`; controles de búsqueda/filtros deshabilitados (pendiente conexión a datos reales).
- `ParrillaPage`: franja semanal estática y `EmptyState`; botones deshabilitados.
- `CabinaPage`: placeholder sin motor conectado (controles deshabilitados).
- `CampanasPage`, `ReportesPage`, `ConfiguracionPage`: contenido placeholder según implementación vigente.

## Tests E2E

- `tests/e2e/app.spec.ts`: abre app Electron, verifica título y navegación entre todas las secciones (Cabina → Biblioteca → Parrilla → Campañas → Reportes → Configuración → Cabina).

## Pendientes (no hacer ahora)

- Cabina real con `AudioEngine` (ya existe en renderer; integrar en UI es trabajo posterior alineado a contrato).
- Conexión real a BD cuando Urdaneta entregue `schema`/migraciones.
- Importación real de archivos y lectura de metadatos.
