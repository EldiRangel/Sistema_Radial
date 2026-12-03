# Modelo de datos — RadioFlow (MVP)

Autor original: Luis Urdaneta. Actualizado por el equipo al integrar la base real.
Base de datos: SQLite con Drizzle ORM.

El esquema completo tiene **16 tablas**. Las seis tablas comerciales y de auditoría
(`advertisers`, `campaigns`, `campaign_media`, `ad_rules`, `incidents`, `audit_log`)
se agregaron en la migración `0001_commercial_campaigns_media_cues.sql`, junto con los
puntos de entrada/salida, fades y hash de archivo de `media`.

## 1. Diagrama

```mermaid
erDiagram
    stations ||--o{ users : tiene
    stations ||--o{ media : tiene
    stations ||--o{ programs : tiene
    stations ||--o{ schedule_versions : tiene
    stations ||--o{ play_sessions : tiene
    stations ||--o{ settings : tiene
    stations ||--o{ advertisers : tiene
    stations ||--o{ campaigns : tiene
    stations ||--o{ incidents : registra
    stations ||--o{ audit_log : registra

    schedule_versions ||--o{ blocks : contiene
    programs ||--o{ blocks : "se emite en"
    blocks ||--o{ block_items : contiene
    media ||--o{ block_items : "se usa en"

    advertisers ||--o{ campaigns : contrata
    campaigns ||--o{ campaign_media : incluye
    media ||--o{ campaign_media : "suena en"
    campaigns ||--o{ ad_rules : limita

    users ||--o{ play_sessions : abre
    play_sessions ||--o{ play_log : registra
    media ||--o{ play_log : "sonó como"
    blocks ||--o{ play_log : "venía de"
    play_sessions ||--o{ incidents : reporta
    media ||--o{ incidents : afecta
    users ||--o{ audit_log : ejecuta
```

## 2. Tablas

Convenciones: nombres en `snake_case` y en plural, PK `id` entero autoincremental.
"Nulo" = si la columna puede quedar vacía.

### stations — la emisora

| Columna    | Tipo    | Nulo | Default           | Para qué sirve                  |
| ---------- | ------- | ---- | ----------------- | ------------------------------- |
| id         | integer | no   | autoincrement     | PK                              |
| name       | text    | no   |                   | Nombre de la emisora            |
| timezone   | text    | no   | `America/Caracas` | Zona horaria para mostrar horas |
| created_at | integer | no   | ahora (epoch ms)  | Cuándo se creó                  |

### users — usuarios

| Columna       | Tipo    | Nulo | Default | Para qué sirve                            |
| ------------- | ------- | ---- | ------- | ----------------------------------------- |
| id            | integer | no   |         | PK                                        |
| station_id    | integer | no   |         | FK → stations                             |
| username      | text    | no   |         | Nombre de usuario (único)                 |
| password_hash | text    | no   |         | Contraseña con hash, nunca en texto plano |
| role          | text    | no   |         | `administrador`, `productor` u `operador` |
| active        | integer | no   | 1       | 1 = activo, 0 = desactivado               |
| created_at    | integer | no   | ahora   | Cuándo se creó                            |

El seed crea `operador` / `operador123` y `admin` / `admin123` solo para desarrollo.

### media — audios de la biblioteca

| Columna     | Tipo    | Nulo | Default      | Para qué sirve                                       |
| ----------- | ------- | ---- | ------------ | ---------------------------------------------------- |
| id          | integer | no   |              | PK                                                   |
| station_id  | integer | no   |              | FK → stations                                        |
| title       | text    | no   |              | Título                                               |
| artist      | text    | sí   |              | Artista o autor                                      |
| genre       | text    | sí   |              | Género                                               |
| type        | text    | no   |              | `cancion`, `jingle`, `cuna`, `promo`, `noticia`      |
| duration_ms | integer | no   |              | Duración en milisegundos                             |
| cue_in_ms   | integer | no   | 0            | Punto de entrada (0 = desde el inicio)               |
| cue_out_ms  | integer | no   | 0            | Punto de salida (0 = hasta el final)                 |
| fade_in_ms  | integer | no   | 0            | Fade de entrada                                      |
| fade_out_ms | integer | no   | 0            | Fade de salida                                       |
| file_hash   | text    | sí   |              | SHA-256 del archivo para detectar duplicados (RF-06) |
| storage_key | text    | no   |              | Nombre relativo, ej. `jingles/welcome.wav`           |
| status      | text    | no   | `disponible` | `disponible` o `faltante`                            |
| created_at  | integer | no   | ahora        | Cuándo se importó                                    |

`storage_key` es único por emisora. El motor de audio lo busca dentro de `<userData>/media`.
Al arrancar, `ensureMediaFiles` genera los audios de demostración, calcula el SHA-256 y
sincroniza `status` y `file_hash`; nunca se guarda una ruta absoluta.

### programs — programas

| Columna     | Tipo    | Nulo | Default | Para qué sirve      |
| ----------- | ------- | ---- | ------- | ------------------- |
| id          | integer | no   |         | PK                  |
| station_id  | integer | no   |         | FK → stations       |
| name        | text    | no   |         | Nombre del programa |
| description | text    | sí   |         | Descripción corta   |

`(station_id, name)` es único.

### schedule_versions — versiones de la parrilla

| Columna      | Tipo    | Nulo | Default    | Para qué sirve           |
| ------------ | ------- | ---- | ---------- | ------------------------ |
| id           | integer | no   |            | PK                       |
| station_id   | integer | no   |            | FK → stations            |
| name         | text    | no   |            | Nombre de la versión     |
| status       | text    | no   | `borrador` | `borrador` o `publicada` |
| created_at   | integer | no   | ahora      | Cuándo se creó           |
| published_at | integer | sí   |            | Cuándo se publicó        |

La app muestra la última versión `publicada`; las versiones en `borrador` solo se cuentan.

### blocks — bloques de la parrilla

| Columna             | Tipo    | Nulo | Default | Para qué sirve                            |
| ------------------- | ------- | ---- | ------- | ----------------------------------------- |
| id                  | integer | no   |         | PK                                        |
| schedule_version_id | integer | no   |         | FK → schedule_versions                    |
| program_id          | integer | sí   |         | FK → programs (puede ser un bloque libre) |
| day_of_week         | integer | no   |         | 1 = lunes … 7 = domingo                   |
| start_time          | text    | no   |         | Hora de inicio `HH:MM` (hora local)       |
| end_time            | text    | no   |         | Hora de fin `HH:MM` (hora local)          |

### block_items — lo que va dentro de cada bloque

| Columna        | Tipo    | Nulo | Default | Para qué sirve                             |
| -------------- | ------- | ---- | ------- | ------------------------------------------ |
| id             | integer | no   |         | PK                                         |
| block_id       | integer | no   |         | FK → blocks                                |
| media_id       | integer | no   |         | FK → media                                 |
| position       | integer | no   |         | Orden dentro del bloque (1, 2, 3…)         |
| scheduled_time | text    | sí   |         | Hora fija `HH:MM`, si el elemento la tiene |

`(block_id, position)` es único.

### advertisers — anunciantes

| Columna    | Tipo    | Nulo | Default | Para qué sirve            |
| ---------- | ------- | ---- | ------- | ------------------------- |
| id         | integer | no   |         | PK                        |
| station_id | integer | no   |         | FK → stations             |
| name       | text    | no   |         | Nombre comercial          |
| contact    | text    | sí   |         | Correo o teléfono         |
| active     | integer | no   | 1       | 1 = activo, 0 = inactivo  |
| created_at | integer | no   | ahora   | Cuándo se registró        |

`(station_id, name)` es único.

### campaigns — campañas contratadas

| Columna       | Tipo    | Nulo | Default | Para qué sirve                         |
| ------------- | ------- | ---- | ------- | -------------------------------------- |
| id            | integer | no   |         | PK                                     |
| station_id    | integer | no   |         | FK → stations                          |
| advertiser_id | integer | no   |         | FK → advertisers                       |
| name          | text    | no   |         | Nombre de la campaña                   |
| start_date    | integer | no   |         | Inicio de vigencia (epoch ms, UTC)     |
| end_date      | integer | no   |         | Fin de vigencia (epoch ms, UTC)        |
| priority      | integer | no   | 0       | Mayor valor = más prioridad            |
| active        | integer | no   | 1       | 1 = habilitada, 0 = desactivada        |
| created_at    | integer | no   | ahora   | Cuándo se creó                         |

El estado que ve la UI se calcula: `inactiva` si `active = 0`, `programada` si aún no
inicia, `vencida` si ya terminó y `activa` dentro de la vigencia.

### campaign_media — cuñas de cada campaña

| Columna     | Tipo    | Nulo | Default | Para qué sirve |
| ----------- | ------- | ---- | ------- | -------------- |
| id          | integer | no   |         | PK             |
| campaign_id | integer | no   |         | FK → campaigns |
| media_id    | integer | no   |         | FK → media     |

`(campaign_id, media_id)` es único. Una cuña es un audio normal; la campaña es el contrato.

### ad_rules — reglas de pauta

| Columna                | Tipo    | Nulo | Default           | Para qué sirve                              |
| ---------------------- | ------- | ---- | ----------------- | ------------------------------------------- |
| id                     | integer | no   |                   | PK                                          |
| campaign_id            | integer | no   |                   | FK → campaigns                              |
| days_of_week           | text    | no   | `1,2,3,4,5,6,7`   | Días ISO separados por coma (1 = lunes)     |
| start_time             | text    | no   |                   | Inicio de la franja `HH:MM`                 |
| end_time               | text    | no   |                   | Fin de la franja `HH:MM`                    |
| max_per_hour           | integer | no   | 0                 | Máximo por hora (0 = sin límite)            |
| max_per_day            | integer | no   | 0                 | Máximo por día (0 = sin límite)             |
| min_separation_minutes | integer | no   | 0                 | Separación mínima entre cuñas de la campaña |

### play_sessions — sesiones de emisión

| Columna    | Tipo    | Nulo | Default | Para qué sirve                               |
| ---------- | ------- | ---- | ------- | -------------------------------------------- |
| id         | integer | no   |         | PK                                           |
| station_id | integer | no   |         | FK → stations                                |
| user_id    | integer | no   |         | FK → users (operador que abrió la sesión)    |
| started_at | integer | no   |         | Inicio (epoch ms, UTC)                       |
| ended_at   | integer | sí   |         | Fin. Si queda vacío, la sesión no cerró bien |

### play_log — historial de lo que sonó

Solo se agregan filas. No se editan ni se borran.

| Columna      | Tipo    | Nulo | Default | Para qué sirve                                    |
| ------------ | ------- | ---- | ------- | ------------------------------------------------- |
| id           | integer | no   |         | PK                                                |
| station_id   | integer | no   |         | FK → stations                                     |
| session_id   | integer | no   |         | FK → play_sessions                                |
| media_id     | integer | no   |         | FK → media                                        |
| block_id     | integer | sí   |         | FK → blocks (vacío si se lanzó a mano)            |
| scheduled_at | integer | sí   |         | Hora programada (epoch ms, UTC)                   |
| started_at   | integer | no   |         | Hora real de inicio (epoch ms, UTC)               |
| ended_at     | integer | sí   |         | Hora real de fin                                  |
| duration_ms  | integer | sí   |         | Duración real                                     |
| status       | text    | no   |         | `completo`, `parcial`, `saltado`, `error`         |
| reason       | text    | sí   |         | Motivo (ej. "detenido por el operador")           |
| user_id      | integer | no   |         | FK → users (operador)                             |

### incidents — incidencias

| Columna     | Tipo    | Nulo | Default | Para qué sirve                          |
| ----------- | ------- | ---- | ------- | --------------------------------------- |
| id          | integer | no   |         | PK                                      |
| station_id  | integer | no   |         | FK → stations                           |
| session_id  | integer | sí   |         | FK → play_sessions                      |
| media_id    | integer | sí   |         | FK → media                              |
| severity    | text    | no   | `leve`  | `leve`, `media` o `grave`               |
| message     | text    | no   |         | Descripción del evento                  |
| created_at  | integer | no   | ahora   | Cuándo se detectó                       |
| resolved_at | integer | sí   |         | Cuándo se resolvió (vacío = abierta)    |

### settings — configuración

| Columna    | Tipo    | Nulo | Default | Para qué sirve                        |
| ---------- | ------- | ---- | ------- | ------------------------------------- |
| id         | integer | no   |         | PK                                    |
| station_id | integer | no   |         | FK → stations                         |
| key        | text    | no   |         | Nombre del ajuste, ej. `crossfade_ms` |
| value      | text    | no   |         | Valor guardado como texto             |

`(station_id, key)` es único. Claves usadas por la app: `station_name`, `timezone`,
`crossfade_ms` y `volume`.

### audit_log — auditoría

| Columna    | Tipo    | Nulo | Default | Para qué sirve                       |
| ---------- | ------- | ---- | ------- | ------------------------------------ |
| id         | integer | no   |         | PK                                   |
| station_id | integer | no   |         | FK → stations                        |
| user_id    | integer | sí   |         | FK → users                           |
| action     | text    | no   |         | Acción realizada, ej. `seed`         |
| entity     | text    | no   |         | Entidad afectada, ej. `media`        |
| entity_id  | integer | sí   |         | ID de la entidad                     |
| details    | text    | sí   |         | Detalle libre o JSON                 |
| created_at | integer | no   | ahora   | Cuándo ocurrió                       |

## 3. Enums

| Campo                    | Valores                                |
| ------------------------ | -------------------------------------- |
| users.role               | administrador, productor, operador     |
| media.type               | cancion, jingle, cuna, promo, noticia  |
| media.status             | disponible, faltante                   |
| schedule_versions.status | borrador, publicada                    |
| play_log.status          | completo, parcial, saltado, error      |
| incidents.severity       | leve, media, grave                     |

## 4. Índices

- `users(username)` único.
- `media(station_id, storage_key)` único.
- `media(station_id, title)` para buscar en la biblioteca.
- `media(type)` para filtrar por tipo.
- `media(station_id, file_hash)` para detectar duplicados.
- `programs(station_id, name)` único.
- `blocks(schedule_version_id, day_of_week, start_time)` para encontrar el bloque actual.
- `block_items(block_id, position)` único y en orden.
- `advertisers(station_id, name)` único.
- `campaigns(station_id, name)` único.
- `campaigns(station_id, start_date, end_date)` para vigencias.
- `campaign_media(campaign_id, media_id)` único.
- `ad_rules(campaign_id)` para cargar reglas.
- `play_log(started_at)` para reportes por fecha.
- `play_log(media_id)` para saber cuántas veces sonó un audio.
- `incidents(station_id, created_at)` para la bandeja de incidencias.
- `settings(station_id, key)` único.
- `audit_log(station_id, created_at)` para revisar actividad.

## 5. Reglas

1. Las horas absolutas (cuándo sonó algo, cuándo se creó algo) se guardan en **UTC como milisegundos** (epoch ms).
2. Las horas de la parrilla se guardan como **`HH:MM` en hora local de la emisora** más `day_of_week`.
3. En `media` se guarda solo el **nombre de archivo relativo** (`storage_key`), nunca una ruta como `C:\Users\...`.
4. `play_log` es **append-only**: si cambia la parrilla después, lo que ya sonó no se toca.
5. Todas las tablas de la emisora llevan `station_id`, aunque el MVP solo tenga una.
6. Las llaves foráneas están activadas (`PRAGMA foreign_keys = ON`).
7. La base vive en `<userData>/radioflow.db`; las migraciones se aplican solas al iniciar.
8. El seed es idempotente: se puede ejecutar en cada arranque sin duplicar filas.

## 6. Supuestos

- Una sola emisora en el MVP. El `station_id` queda para una versión futura.
- Una cuña es un audio normal (`media` con `type = cuna`); la campaña es otra tabla que apunta a `media`.
- Si un archivo no está, `media.status` pasa a `faltante` y no se emite.
- Los audios de demostración se generan como WAV en `<userData>/media`; uno de ellos
  (`promos/fin-de-semana.wav`) falta a propósito para probar el estado `faltante`.

## 7. Datos de demostración

El seed crea:

- 1 emisora, 2 usuarios y 4 ajustes.
- 20 audios (19 disponibles y 1 faltante), 6 programas.
- 1 parrilla publicada con 20 bloques semanales y 1 versión en borrador.
- 4 anunciantes, 4 campañas, sus cuñas y reglas de pauta.
- 1 sesión de emisión, 6 registros en `play_log`, 2 incidencias y 1 registro de auditoría.
