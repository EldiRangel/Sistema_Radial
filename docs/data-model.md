# Modelo de datos — RadioFlow (MVP)

Autor: Luis Urdaneta. Base de datos: SQLite con Drizzle ORM.

Para el primer corte solo hay **10 tablas**. Campañas, anunciantes, incidencias y auditoría se agregan después con otra migración (ver "Lo que falta").

## 1. Diagrama

```mermaid
erDiagram
    stations ||--o{ users : tiene
    stations ||--o{ media : tiene
    stations ||--o{ programs : tiene
    stations ||--o{ schedule_versions : tiene
    stations ||--o{ play_sessions : tiene
    stations ||--o{ settings : tiene
    schedule_versions ||--o{ blocks : contiene
    programs ||--o{ blocks : "se emite en"
    blocks ||--o{ block_items : contiene
    media ||--o{ block_items : "se usa en"
    users ||--o{ play_sessions : abre
    play_sessions ||--o{ play_log : registra
    media ||--o{ play_log : "sono como"
    blocks ||--o{ play_log : "venia de"
```

## 2. Tablas

Convenciones: nombres en `snake_case` y en plural, PK `id` entero autoincremental. "Nulo" = si la columna puede quedar vacía.

### stations — la emisora

| Columna    | Tipo    | Nulo | Default            | Para qué sirve                |
| ---------- | ------- | ---- | ------------------ | ----------------------------- |
| id         | integer | no   | autoincrement      | PK                            |
| name       | text    | no   |                    | Nombre de la emisora          |
| timezone   | text    | no   | `America/Caracas`  | Zona horaria para mostrar horas |
| created_at | integer | no   | ahora (epoch ms)   | Cuándo se creó                |

### users — usuarios

| Columna       | Tipo    | Nulo | Default | Para qué sirve                                   |
| ------------- | ------- | ---- | ------- | ------------------------------------------------ |
| id            | integer | no   |         | PK                                               |
| station_id    | integer | no   |         | FK → stations                                    |
| username      | text    | no   |         | Nombre de usuario (único)                        |
| password_hash | text    | no   |         | Contraseña con hash, nunca en texto plano        |
| role          | text    | no   |         | `administrador`, `productor` u `operador`        |
| active        | integer | no   | 1       | 1 = activo, 0 = desactivado                      |
| created_at    | integer | no   | ahora   | Cuándo se creó                                   |

### media — audios de la biblioteca

| Columna     | Tipo    | Nulo | Default      | Para qué sirve                                            |
| ----------- | ------- | ---- | ------------ | --------------------------------------------------------- |
| id          | integer | no   |              | PK                                                        |
| station_id  | integer | no   |              | FK → stations                                             |
| title       | text    | no   |              | Título                                                    |
| artist      | text    | sí   |              | Artista o autor                                           |
| genre       | text    | sí   |              | Género                                                    |
| type        | text    | no   |              | `cancion`, `jingle`, `cuna`, `promo`, `noticia`           |
| duration_ms | integer | no   |              | Duración en milisegundos                                  |
| storage_key | text    | no   |              | Nombre de archivo relativo, ej. `jingles/welcome.wav`     |
| status      | text    | no   | `disponible` | `disponible` o `faltante`                                 |
| created_at  | integer | no   | ahora        | Cuándo se importó                                         |

`storage_key` es único por emisora. El motor de audio lo busca dentro de `<userData>/media`.

### programs — programas

| Columna     | Tipo    | Nulo | Default | Para qué sirve       |
| ----------- | ------- | ---- | ------- | -------------------- |
| id          | integer | no   |         | PK                   |
| station_id  | integer | no   |         | FK → stations        |
| name        | text    | no   |         | Nombre del programa  |
| description | text    | sí   |         | Descripción corta    |

### schedule_versions — versiones de la parrilla

| Columna      | Tipo    | Nulo | Default    | Para qué sirve                    |
| ------------ | ------- | ---- | ---------- | --------------------------------- |
| id           | integer | no   |            | PK                                |
| station_id   | integer | no   |            | FK → stations                     |
| name         | text    | no   |            | Nombre de la versión              |
| status       | text    | no   | `borrador` | `borrador` o `publicada`          |
| created_at   | integer | no   | ahora      | Cuándo se creó                    |
| published_at | integer | sí   |            | Cuándo se publicó                 |

### blocks — bloques de la parrilla

| Columna             | Tipo    | Nulo | Default | Para qué sirve                              |
| ------------------- | ------- | ---- | ------- | ------------------------------------------- |
| id                  | integer | no   |         | PK                                          |
| schedule_version_id | integer | no   |         | FK → schedule_versions                      |
| program_id          | integer | sí   |         | FK → programs (puede ser un bloque libre)   |
| day_of_week         | integer | no   |         | 1 = lunes … 7 = domingo                     |
| start_time          | text    | no   |         | Hora de inicio `HH:MM` (hora local)         |
| end_time            | text    | no   |         | Hora de fin `HH:MM` (hora local)            |

### block_items — lo que va dentro de cada bloque

| Columna        | Tipo    | Nulo | Default | Para qué sirve                              |
| -------------- | ------- | ---- | ------- | ------------------------------------------- |
| id             | integer | no   |         | PK                                          |
| block_id       | integer | no   |         | FK → blocks                                 |
| media_id       | integer | no   |         | FK → media                                  |
| position       | integer | no   |         | Orden dentro del bloque (1, 2, 3…)          |
| scheduled_time | text    | sí   |         | Hora fija `HH:MM`, si el elemento la tiene  |

### play_sessions — sesiones de emisión

| Columna    | Tipo    | Nulo | Default | Para qué sirve                                   |
| ---------- | ------- | ---- | ------- | ------------------------------------------------ |
| id         | integer | no   |         | PK                                               |
| station_id | integer | no   |         | FK → stations                                    |
| user_id    | integer | no   |         | FK → users (operador que abrió la sesión)        |
| started_at | integer | no   |         | Inicio (epoch ms, UTC)                           |
| ended_at   | integer | sí   |         | Fin. Si queda vacío, la sesión no cerró bien     |

### play_log — historial de lo que sonó

Solo se agregan filas. No se editan ni se borran.

| Columna      | Tipo    | Nulo | Default | Para qué sirve                                           |
| ------------ | ------- | ---- | ------- | -------------------------------------------------------- |
| id           | integer | no   |         | PK                                                       |
| station_id   | integer | no   |         | FK → stations                                            |
| session_id   | integer | no   |         | FK → play_sessions                                       |
| media_id     | integer | no   |         | FK → media                                               |
| block_id     | integer | sí   |         | FK → blocks (vacío si se lanzó a mano)                   |
| scheduled_at | integer | sí   |         | Hora programada (epoch ms, UTC)                          |
| started_at   | integer | no   |         | Hora real de inicio (epoch ms, UTC)                      |
| ended_at     | integer | sí   |         | Hora real de fin                                         |
| duration_ms  | integer | sí   |         | Duración real                                            |
| status       | text    | no   |         | `completo`, `parcial`, `saltado`, `error`                |
| reason       | text    | sí   |         | Motivo (ej. "enlace en vivo", "archivo faltante")        |
| user_id      | integer | no   |         | FK → users (operador)                                    |

### settings — configuración

| Columna    | Tipo    | Nulo | Default | Para qué sirve                          |
| ---------- | ------- | ---- | ------- | --------------------------------------- |
| id         | integer | no   |         | PK                                      |
| station_id | integer | no   |         | FK → stations                           |
| key        | text    | no   |         | Nombre del ajuste, ej. `crossfade_ms`   |
| value      | text    | no   |         | Valor guardado como texto               |

`(station_id, key)` es único.

## 3. Enums

| Campo                    | Valores                                         |
| ------------------------ | ----------------------------------------------- |
| users.role               | administrador, productor, operador              |
| media.type               | cancion, jingle, cuna, promo, noticia           |
| media.status             | disponible, faltante                            |
| schedule_versions.status | borrador, publicada                             |
| play_log.status          | completo, parcial, saltado, error               |

## 4. Índices

- `users(username)` único.
- `media(station_id, storage_key)` único.
- `media(station_id, title)` para buscar en la biblioteca.
- `media(type)` para filtrar por tipo.
- `blocks(schedule_version_id, day_of_week, start_time)` para encontrar el bloque actual.
- `block_items(block_id, position)` para ordenar el contenido.
- `play_log(started_at)` para reportes por fecha.
- `play_log(media_id)` para saber cuántas veces sonó un audio.
- `settings(station_id, key)` único.

## 5. Reglas

1. Las horas absolutas (cuándo sonó algo, cuándo se creó algo) se guardan en **UTC como milisegundos** (epoch ms).
2. Las horas de la parrilla se guardan como **`HH:MM` en hora local de la emisora** más `day_of_week`.
3. En `media` se guarda solo el **nombre de archivo relativo** (`storage_key`), nunca una ruta como `C:\Users\...`.
4. `play_log` es **append-only**: si cambia la parrilla después, lo que ya sonó no se toca.
5. Todas las tablas de la emisora llevan `station_id`, aunque el MVP solo tenga una.
6. Las llaves foráneas están activadas (`PRAGMA foreign_keys = ON`).

## 6. Supuestos

- Una sola emisora en el MVP. El `station_id` queda para una versión futura.
- Una cuña es un audio normal (`media` con `type = cuna`). Cuando se agreguen campañas, serán otra tabla que apunte a `media`.
- Si un archivo no está, `media.status` pasa a `faltante` y no se emite.

## 7. Lo que falta (versión siguiente)

`advertisers`, `campaigns`, `campaign_media`, `ad_rules` (pautas comerciales), `incidents` y `audit_log`. No están en el primer corte porque el flujo importar → programar → reproducir → log no los necesita.
