# Base de datos (`main/db`)

| Archivo / carpeta | Uso |
|---|---|
| `client.ts` | Abre SQLite, activa WAL y `foreign_keys`, crea el cliente Drizzle y aplica migraciones. |
| `schema.ts` | 16 tablas, columnas, índices y relaciones. |
| `seed.ts` | Emisora, usuarios, ajustes, medios, programas, parrilla, campañas, sesión, `play_log`, incidencias y auditoría. |
| `demo-data.ts` | Datos de demostración: 20 audios, 6 programas, 20 bloques publicados y 1 borrador. |
| `media-files.ts` | Genera los WAV de demostración, calcula SHA-256 y sincroniza `status`/`file_hash`. |
| `queries.ts` | Biblioteca, parrilla publicada, campañas, reportes, ajustes y registro de emisiones. |
| `init.ts` | Resuelve `<userData>`, abre la base, aplica migraciones, ejecuta el seed y prepara los medios. |
| `schema/` | Si el esquema crece, se divide por dominio. |
| `seed/` | Si el seed crece, se divide por dominio. |

Las migraciones SQL viven en `drizzle/` (raíz del repositorio), no en esta carpeta.
La app las aplica sola al arrancar sobre `<userData>/radioflow.db`.

## Tablas

- `stations`, `users`
- `media`, `programs`
- `schedule_versions`, `blocks`, `block_items`
- `advertisers`, `campaigns`, `campaign_media`, `ad_rules`
- `play_sessions`, `play_log`, `incidents`
- `settings`, `audit_log`

## Reglas

- Las horas se guardan en UTC (epoch ms) y se muestran en hora local.
- Las horas de parrilla se guardan como `HH:MM` + `day_of_week`.
- `storage_key` es relativo a `<userData>/media`; nunca una ruta absoluta.
- El `play_log` es append-only: no se edita ni se borra.
- Las migraciones se versionan en Git.
- Los datos locales (`data/`, `*.db`) no se versionan.
