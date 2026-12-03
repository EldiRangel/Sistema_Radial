# Migraciones (`drizzle`)

Esta carpeta la genera `drizzle-kit` a partir de `src/main/db/schema.ts`.

| Archivo / carpeta | Uso |
|---|---|
| `0000_*.sql` | Migración inicial: 10 tablas base. |
| `0001_commercial_campaigns_media_cues.sql` | Comercial, incidencias, auditoría, cues/fades y hash. |
| `meta/_journal.json` | Registro de migraciones aplicadas. |
| `meta/*_snapshot.json` | Estado del esquema en cada migración. |

## Cómo se aplican

La aplicación aplica las migraciones automáticamente al iniciar, sobre
`<userData>/radioflow.db` (`src/main/db/init.ts`). En desarrollo, `userData` es
`%APPDATA%\radioflow`; las pruebas E2E lo aíslan con `RADIOFLOW_USER_DATA`.

`npm run db:migrate` aplica las migraciones a `./data/radioflow.db`, la base de
trabajo usada por `drizzle-kit` (ver `drizzle.config.ts`). Es una herramienta de
desarrollo; no reemplaza la inicialización automática de la app.

## Comandos

```bash
npm run db:generate   # genera una migración nueva al cambiar schema.ts
npm run db:migrate    # aplica las migraciones a ./data/radioflow.db
npm run db:studio     # abre Drizzle Studio
```

## Regla

Las migraciones se versionan en Git. No se editan a mano después de aplicadas; se crea una nueva migración.
