# Luis Urdaneta — qué hacer, en sencillo

Luis, tu trabajo es **preparar la “nevera” de datos** de RadioFlow. No hagas pantallas ni botones: eso lo hace Esteban. Tú solo dejas listo dónde se guarda la información y cómo se crea la base por primera vez.

## En una frase

Haz un documento con los planos de las tablas y luego crea esas tablas en SQLite con Drizzle, junto con un datos inicial mínimo para que la app arranque.

## Paso 1 — El plano (documento)

Crea `docs/data-model.md` con:

1. Un dibujo sencillo de las tablas y cómo se unen (Mermaid).
2. Una lista de cada tabla con sus columnas: nombre, tipo, si puede estar vacía, valor por defecto y para qué sirve.
3. Las reglas: por ejemplo, “toda hora se guarda como HH:MM”, “todo audio se guarda con un nombre de archivo, no con una ruta”.

Las tablas importantes son: `media` (audios), `programs` (programas), `schedule_versions` (versiones de parrilla), `blocks` (bloques), `block_items` (lo que va dentro de cada bloque), `play_log` (historial de lo que sonó) y `settings` (configuración). Si necesitas `campaigns` (campañas) y `advertisers` (anunciantes), inclúyelas también.

## Paso 2 — Crear las tablas de verdad

Crea `src/main/db/schema.ts` con Drizzle usando exactamente las tablas del documento. Luego crea la primera migración en `drizzle/` y el archivo `src/main/db/client.ts` para abrir la base.

## Paso 3 — Datos iniciales

Crea `src/main/db/seed.ts` con lo mínimo para probar: una emisora, un usuario de prueba, un par de audios de ejemplo y la configuración inicial. Que se pueda ejecutar dos veces sin duplicar nada.

Regla clave para el audio: en `media` guarda solo el **nombre del archivo** en `storage_key`, por ejemplo `jingles/welcome.wav`. No guardes `C:\Users\...`. El motor de Chirinos leerá ese nombre desde `<userData>/media`.

## Cómo sabemos que está listo

- El documento se entiende sin explicación oral.
- `npm run db:generate` crea la migración sin errores.
- La base se crea desde cero y el seed funciona dos veces seguidas.
- Chirinos confirma que los campos de audio le sirven y Eldi confirma que cubre los requisitos.

## No hagas

- No hagas UI ni pantallas.
- No inventes tablas para streaming, multiemisora ni móvil.
- No guardes rutas absolutas de Windows en la base.

Si algo del plano no te cuadra, dímelo antes de escribir la migración: es más barato cambiar un papel que una base ya creada.
