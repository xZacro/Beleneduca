# Despliegue y Operacion

Esta guia deja un camino claro para staging y produccion sobre la API actual.

## Lo que ya existe

- API local con `health` y `ready`
- Frontend Vite en modo API-only
- Persistencia JSON para desarrollo y Prisma/PostgreSQL para entornos reales
- CI con `lint + build + test:api + test:api:prisma`
- Seed funcional para usuarios, colegios, ciclos y workspaces

## Variables de entorno

Ejemplos incluidos:

- [`.env.example`](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/.env.example)
- [`.env.staging.example`](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/.env.staging.example)
- [`.env.production.example`](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/.env.production.example)

Variables clave:

- `FNI_API_PORT`: puerto del backend
- `FNI_API_STORAGE`: `json` o `prisma`
- `DATABASE_URL`: obligatorio en `prisma`
- `FNI_LOG_LEVEL`: `debug`, `info`, `warn`, `error`
- `FNI_LOG_FORMAT`: `pretty` o `json`
- `FNI_REQUEST_LOG`: `true` para log por request, recomendado en staging
- `FNI_DOCUMENT_TRASH_DAYS`: dias de recuperacion para nuevas eliminaciones, 30 por defecto, entre 1 y 365
- `FNI_SERVE_STATIC`: sirve `dist/` desde la API cuando vale `true`
- `FNI_STATIC_DIR`: carpeta a servir, por defecto `dist`
- `FNI_RECOVERY_EMAIL_TO`: correo que recibe las solicitudes de recuperacion
- `FNI_RECOVERY_EMAIL_FROM`: remitente visible del correo automatico
- `FNI_SMTP_HOST`: servidor SMTP
- `FNI_SMTP_PORT`: puerto SMTP
- `FNI_SMTP_SECURE`: `true` si el SMTP usa TLS directo
- `FNI_SMTP_USER`: usuario SMTP
- `FNI_SMTP_PASSWORD`: clave o app password SMTP

## Checklist de staging

1. Copiar [`.env.staging.example`](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/.env.staging.example) a `.env`.
2. Confirmar PostgreSQL accesible en una base aislada de staging.
3. Aplicar migraciones con `npm run db:deploy` y generar el cliente con `npm run db:generate`. No crear primero el esquema con `db:push`: las migraciones necesitan conservar su historial.
4. Solo en una base nueva y ficticia, sembrar datos base con `npm run db:seed`. No usar semillas sobre datos reales ni durante una actualización.
5. Validar el proyecto con `npm run check:full`.
6. Levantar la API con `npm run api`.
7. Confirmar `GET /api/health` y `GET /api/ready`.
8. Levantar frontend con `npm run dev` o publicar `dist/` despues de `npm run build`.

## Despliegue con un solo proceso

La API ahora puede servir el frontend compilado cuando:

- `FNI_SERVE_STATIC=true`
- `FNI_STATIC_DIR=dist`

Con eso:

- `/api/*` sigue yendo al backend
- rutas SPA como `/login` o `/foundation/dashboard` responden `index.html`
- assets en `dist/assets/*` salen directo desde el mismo proceso Node

## Stack de produccion recomendado

Hay un stack listo en [docker-compose.prod.yml](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/docker-compose.prod.yml).

Incluye:

- `caddy` como terminador HTTPS y proxy inverso
- `app` con la imagen del proyecto
- `postgres` interno y persistente
- volumen separado para documentos

Variables que debes definir al desplegar:

- `POSTGRES_PASSWORD`: contrasena del superusuario de PostgreSQL

Flujo recomendado:

1. Copia el repo o la imagen al VPS.
2. Configura `POSTGRES_PASSWORD`.
3. Ejecuta `docker compose -f docker-compose.prod.yml up -d --build`.
4. Corre `docker compose -f docker-compose.prod.yml --profile tools run --rm seed` una sola vez.
5. Verifica `GET /api/ready`.
6. Comprueba `https://fnibeleneduca.cl` y `https://www.fnibeleneduca.cl`.

### Actualizar la web con un solo comando

Para cambios de pantallas, textos o codigo que no requieren modificar el esquema de
PostgreSQL, sube primero los cambios revisados a la rama `main` de GitHub. Luego,
desde la carpeta del proyecto en el servidor, ejecuta:

```bash
bash scripts/ops/actualizar-web.sh
```

La primera vez, si el servidor todavia no tiene este script, descargalo con
`git pull --ff-only origin main` antes de ejecutar el comando.

El script descarga `main`, acepta solo avances sin conflictos, construye la nueva
imagen mientras la version anterior sigue funcionando y reemplaza el servicio
`app`. Finalmente espera una respuesta correcta de `/api/ready` dentro del
contenedor. El reemplazo de `app` puede causar una breve interrupcion del acceso.

No reinicia PostgreSQL ni Caddy, conserva los volumenes de documentos y datos y no
ejecuta semillas. Si encuentra cambios locales pendientes o cambios en el esquema
o las migraciones de Prisma, se detiene antes de actualizar. Esta pensado para una
instalacion existente en `main`, con `app` y `postgres` ya en ejecucion.

Si la construccion falla, la version anterior continua en ejecucion. Si la
comprobacion final falla, el comando informa el error; no hace una reversion
automatica. Revisa el servicio con
`docker compose -f docker-compose.prod.yml logs --tail 80 app` y comprueba tambien
`https://fnibeleneduca.cl` desde el navegador.

### Publicacion de la eliminacion de permanentes

Esta entrega modifica el esquema: incluye `20261122_permanent_library_deletion`, que agrega la fecha de retiro de biblioteca sin modificar las evidencias existentes. El actualizador simple anterior se detendra ante ese cambio; preparar un respaldo conjunto de PostgreSQL y documentos y aplicar las migraciones con la configuracion real antes de levantar la nueva API. Seguir el procedimiento de migraciones de esta guia, sin ejecutar semillas sobre los datos reales. El comportamiento de retencion y limpieza se detalla en [Base de datos](database.md#eliminacion-de-documentos-permanentes).

Despues de publicar, comprobar disponibilidad, consulta y descarga de una evidencia historica, biblioteca activa y permisos de Colegio. La verificacion local del desarrollo no confirma la publicacion en Hostinger; su estado se registra por separado en [Avance de Documentos](avance-documentos.md).

La entrega incorpora ademas `20261123_document_recovery` para la papelera. Aplicar tambien esa migracion antes de iniciar la nueva API y respaldar base y PDF juntos. El Compose de produccion pasa `FNI_DOCUMENT_TRASH_DAYS`, con valor predeterminado 30. Verificar en un entorno de prueba la ruta Documentos → Papelera, una restauracion al indicador y otra a la biblioteca, y comprobar que Colegio no restaure permanentes ni un PDF de ciclo cerrado. La limpieza de vencidos corre al iniciar la API y cada cinco minutos; si la API se detiene, la limpieza espera al siguiente inicio, sin extender el plazo de restauracion.

Para No aplica documental se agrega `20261123_document_not_applicable`. Aplicar todas las migraciones pendientes con la imagen revisada antes de iniciar la nueva API; el orden de estas migraciones aditivas no requiere cargar semillas. Comprobar en prueba un indicador sin PDF, motivo obligatorio, visibilidad del motivo entre Colegio y Fundacion, retorno a PDF pendiente, rechazo con PDF existentes y consulta sin edicion de un ciclo cerrado. Los respaldos Prisma de esta version incluyen `indicator_document_requirements`.

Los cambios de esquema requieren un despliegue planificado con respaldo y las
migraciones correspondientes; no ejecutes `db:seed` como parte de una actualizacion
normal.

Para habilitar varios PDF por indicador y Documentos permanentes, sigue este orden.

1. Con el código de la versión revisada, construye las imágenes de `app` y
   `seed` antes de la ventana de actualización.
2. Detén `app` para pausar las cargas durante la migración y respalda PostgreSQL
   y el volumen `fni_documents` desde ese mismo estado.
3. Ejecuta la migración con
   `docker compose -f docker-compose.prod.yml --profile tools run --rm --no-deps seed npm run db:deploy`.
   La migración incorpora las referencias de los PDF previos a la lista de evidencias.
4. Levanta la nueva imagen con `docker compose -f docker-compose.prod.yml up -d --no-deps app`.
   Verifica `/api/ready` y comprueba que un PDF anterior siga abriendo.

Si solo cambiaste configuracion:

1. cambia las variables de entorno
2. reinicia el stack con `docker compose -f docker-compose.prod.yml up -d`

Si solo cambiaste datos:

1. corre un backup con `npm run ops:backup:prisma`
2. modifica PostgreSQL o el storage de documentos
3. revalida con `GET /api/ready`

## Contenedor base

Hay un contenedor listo en [Dockerfile](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/Dockerfile).

Flujo:

1. instala dependencias
2. compila frontend
3. copia `dist`, `server`, `prisma` y el schema compartido
4. levanta `server/api-server.mjs`

Uso de referencia:

1. construir imagen: `docker build -t fni-portal .`
2. correrla con variables reales de entorno
3. exponer `4100`

## Checklist de produccion

1. Partir desde [`.env.production.example`](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/.env.production.example).
2. Usar `FNI_API_STORAGE=prisma`.
3. Configurar una `DATABASE_URL` real y protegida.
4. Mantener `FNI_LOG_FORMAT=json`.
5. Ejecutar `npm run check:full` antes de desplegar.
6. Confirmar que `GET /api/ready` responda `200`.
7. Definir respaldos periodicos de PostgreSQL mas el storage local de documentos.
8. Si usas un solo proceso para frontend + backend, activar `FNI_SERVE_STATIC=true`.
9. Si usas Docker Compose, preferir [docker-compose.prod.yml](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/docker-compose.prod.yml).

## Respaldos operativos

Hay dos comandos de exportacion:

- `npm run ops:backup:json`
- `npm run ops:backup:prisma`

Tambien puedes usar `npm run ops:backup` y toma el modo desde `FNI_API_STORAGE`.

Salida:

- genera una carpeta bajo `backups/<timestamp>-<mode>/`
- escribe `manifest.json`
- en modo `json` copia `server/.data`
- en modo `prisma` exporta tablas clave a `database.json` y copia `documents/` si existe
- en modo `prisma` también copia `audit-proof/` e informa `copiedAuditProof` en el manifiesto; el modo JSON lo incluye al copiar el directorio de datos completo

Importante:

- el backup `prisma` es un respaldo logico de la aplicacion, no reemplaza un `pg_dump` o backup administrado del motor
- los PDFs siguen viviendo en storage local, asi que deben respaldarse junto con la base
- los tres archivos de `audit-proof/` (historial, cierre firmado y clave) deben respaldarse juntos y con acceso restringido. Pausar las escrituras de la API durante la copia, o usar una instantánea coherente; la copia simple no garantiza consistencia con actividad concurrente. No borrar ni regenerar la clave para resolver errores de integridad.

La entrega local del 30 de noviembre agrega `202611300002_activity_audit_indexes`, solo con índices de auditoría. Aplicar esta y las migraciones acumuladas después de la aprobación y del respaldo conjunto; no ejecutar semillas sobre datos reales. El volumen persistente debe conservar `audit-proof/` entre recreaciones de la API. Su escritura está diseñada para un solo proceso API. Alcance, límites y pendientes con TI en [Actividad y seguridad](actividad-seguridad.md); la copia externa y la restauración de producción siguen sin verificarse.

## Monitoreo minimo recomendado

La preparación específica de esta entrega acumulada está en [Entrega de servidor, 1 de diciembre de 2026](entrega-servidor-20261201.md). El camino aprobado es recibir `main` mediante Git y ejecutar `scripts/ops/publicar-version.sh`: construye antes de pausar, respalda la base y el volumen completo, aplica migraciones sin semillas y verifica disponibilidad. No usar el actualizador de ajustes pequeños para saltarse su bloqueo de cambios de esquema. El paquete local es una alternativa opcional.

Si la persona administradora está bloqueada y no hay remitente de correo, usar la [recuperación autorizada por consola](recuperacion-acceso.md). Recibe la nueva clave por entrada oculta, preserva el perfil y cierra las sesiones de esa cuenta, sin necesitar un ingreso previo al portal.

La opción Permitir cambios en esta demo es exclusivamente local: exige `NODE_ENV` distinto de production, JSON, escucha 127.0.0.1 y `FNI_DEMO_MODE=true`/`FNI_DEMO_PROFILE_EDIT=true`. No agregar esos indicadores al despliegue. `NODE_ENV=production` rechaza la edición desde otro perfil. La imagen incluye `src/shared/fni/profilePreviewPolicy.mjs` y `src/shared/security/passwordPolicy.mjs`, importados por el servidor, además de los esquemas compartidos. Estas copias se revisaron en código; la construcción y comprobación de la imagen final siguen formando parte de la entrega posterior. No hay migración nueva por esta opción.

- `GET /api/health`: confirma que el proceso HTTP esta arriba
- `GET /api/ready`: confirma storage y documents accesibles

## Logging

La API ahora soporta:

- `FNI_LOG_LEVEL`
- `FNI_LOG_FORMAT`
- `FNI_REQUEST_LOG`

Recomendacion:

- desarrollo local: `pretty` + `FNI_REQUEST_LOG=false`
- staging: `json` + `FNI_REQUEST_LOG=true`
- produccion: `json` + `FNI_REQUEST_LOG=false` o `true` segun volumen y observabilidad
