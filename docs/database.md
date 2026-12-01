# Base de datos FNI

El proyecto ya puede correr con dos modos de persistencia sin cambiar el frontend:

- `FNI_API_STORAGE=json`: usa `server/.data/db.json`
- `FNI_API_STORAGE=prisma`: usa PostgreSQL mediante Prisma

## Que se agrego

- `prisma/schema.prisma` con el modelo relacional base
- `prisma.config.ts` para Prisma 7 y carga de `DATABASE_URL`
- `prisma/seed.mjs` para poblar una base demo completa
- `prisma/import-json.mjs` para migrar workspaces desde `server/.data/db.json`
- `prisma/upsert-user.mjs` para crear o actualizar usuarios reales en PostgreSQL
- `docker-compose.yml` para levantar PostgreSQL local rapido
- `.env.example` con `DATABASE_URL` y `FNI_API_STORAGE`
- Scripts `db:*` en `package.json`
- Script `ops:backup:prisma` para export operacional del estado actual

## Tablas principales

- `users` y `user_roles`
- `schools`
- `cycles`
- `areas`
- `indicators`
- `fni_workspaces`
- `indicator_responses`
- `permanent_documents`
- `indicator_evidence`
- `indicator_document_requirements`
- `indicator_reviews`
- `user_sessions`
- `audit_events`

## Decisiones de modelado

- Los PDF no van dentro de la base. `permanent_documents` guarda los metadatos y la cadena de versiones de la biblioteca por colegio. `indicator_evidence` guarda varios archivos o referencias a una version permanente por indicador y workspace. `indicator_responses.file_storage_key` conserva la referencia de compatibilidad para documentos anteriores.
- El detalle de preguntas por indicador se guarda como `Json` en `questions`, para respetar el esquema dinamico del frontend.
- El estado agregado que necesita la vista de fundacion queda en `fni_workspaces.review_status`.
- El catalogo se genera desde `src/shared/fni/schema/evaluacionSchema.ts`, asi evitamos duplicar el origen de verdad.
- Los documentos subidos siguen en storage local. Si importas desde JSON, migras metadata y referencias; los archivos locales siguen viviendo en `server/.data/documents*`.
- Si el JSON trae PDFs embebidos como `dataUrl`, el importador ahora los materializa al storage local de documentos en vez de guardarlos inline en PostgreSQL.

### Vinculacion de permanentes entre indicadores

- La categoria de biblioteca clasifica el documento y no restringe su uso a un indicador fijo. Una version vigente del mismo colegio puede adquirir varios usos en indicadores documentales y ciclos editables. La clave existente por workspace, indicador y permanente impide duplicar el mismo uso; esta ampliacion no requiere otra migracion.
- La API comprueba el indicador, colegio, estado del ciclo, envio escolar y No aplica. Una version anterior o retirada no adquiere nuevos usos. Repetir un vinculo ya existente devuelve el mismo registro, sin crear otra evidencia ni otro evento de auditoria.
- Cada evidencia referencia la version elegida, sin copiar el PDF ni actualizar automaticamente otros usos cuando se sube una version nueva. Desvincular un uso conserva la biblioteca y los otros indicadores. La eliminacion de biblioteca sigue evaluando todos los usos y protegiendo los ciclos cerrados.
- Verificacion compartida para JSON y Prisma en [permanent-link-cases.mjs](../server/tests/permanent-link-cases.mjs), incluidos vinculos simultaneos y eliminacion concurrente. Se conservan la cola de escritura JSON y el bloqueo compartido de biblioteca en Prisma.

### Eliminacion de documentos permanentes

La migracion `20261122_permanent_library_deletion` agrega `permanent_documents.deleted_at`, nullable, y un indice por colegio y fecha de eliminacion. Las filas existentes permanecen activas. Aplicar `npm run db:deploy` con la configuracion del entorno antes de iniciar esta version de la API; generar Prisma y compilar la imagen no aplica la migracion a la base.

- Eliminar de la biblioteca oculta el permanente y sus versiones seleccionadas de los listados, la descarga directa y las nuevas vinculaciones. No reactiva automaticamente una version anterior. Se mantienen metadatos para la cadena de versiones y la trazabilidad. La recuperacion temporal se incorpora con la migracion posterior descrita abajo.
- Se retiran sus vinculos de ciclos abiertos. Las referencias y los bytes usados en ciclos cerrados o archivados se conservan y siguen consultables mediante la evidencia de ese ciclo. El borrado de biblioteca no altera esos registros historicos.
- El PDF fisico se elimina cuando el permanente retirado ya no tiene referencias de evidencia ni una ventana de recuperacion vigente. Si un ciclo protegido se reabre expresamente y se retira su ultimo vinculo, se vuelve a comprobar esa condicion. Los errores de limpieza se registran sin volver a habilitar el documento en la biblioteca.
- La confirmacion consulta los usos reales y entrega una huella de la seleccion. La API vuelve a comprobarla en la operacion de escritura: cambios en los usos o en la proteccion de sus ciclos obligan a revisar una confirmacion actualizada, sin cambios parciales de metadatos. JSON usa su cola de escritura; Prisma coordina biblioteca, ciclos y workspaces dentro de una transaccion y con bloqueos compartidos para nuevas vinculaciones.
- El importador JSON conserva `deletedAt`. Tolera la ausencia del PDF de un permanente retirado sin usos, pero exige el archivo de toda evidencia permanente que importe. Respaldar la base y el directorio de documentos juntos, incluidos los PDF retirados de biblioteca que conservan evidencias historicas.

Los endpoints de consulta previa y eliminacion requieren permisos de Fundacion o Administracion sobre el colegio. El acceso de Colegio mantiene consulta y descarga segun sus permisos, sin eliminar desde la biblioteca. Las reglas tienen pruebas HTTP con JSON y PostgreSQL temporal en [permanent-deletion-cases.mjs](../server/tests/permanent-deletion-cases.mjs).

### Papelera y recuperacion temporal

La migracion `20261123_document_recovery` agrega `restore_until` y `deleted_by_name` a `permanent_documents`; agrega tambien `deleted_at`, `restore_until` y `deleted_by_name` a `indicator_evidence`, con indices para buscar vencimientos. Los campos son nullable: los documentos ya retirados sin plazo de recuperacion no se habilitan automaticamente ni se presume que su PDF exista.

- Las eliminaciones nuevas de PDF propios del ciclo y los originales retirados al reemplazar un PDF se guardan temporalmente en la misma tabla, con nombre, contexto, autor del borrado y plazo. Las lecturas de workspace, descargas y operaciones de lote filtran las evidencias retiradas.
- El plazo inicial es de 30 dias y se configura con `FNI_DOCUMENT_TRASH_DAYS`, entero entre 1 y 365. Se calcula al eliminar cada archivo; cambiar la configuracion afecta las eliminaciones posteriores. Es una ventana operativa de recuperacion, no una definicion legal de retencion de documentos.
- Restaurar un PDF del ciclo lo agrega de nuevo a su indicador sin sustituir otros archivos, conservando el nombre y los bytes originales. Se verifican nuevamente colegio, indicador, estado de envio, cierre, vencimiento y existencia del archivo dentro de la escritura. Una marca de la eliminacion evita restaurar una seleccion antigua despues de otro borrado.
- Restaurar un permanente requiere permisos de Fundacion o Administracion y lo devuelve a la biblioteca o al historial, segun su cadena de versiones. No repone automaticamente los vinculos retirados de ciclos abiertos. Las evidencias cerradas que se conservaron permanecen intactas.
- Desvincular un permanente del ciclo no borra el PDF y no crea un archivo adicional en papelera; puede vincularse otra vez desde la biblioteca si sigue vigente y el ciclo permite cambios.
- La API procesa hasta 100 vencimientos al iniciar y cada cinco minutos mientras funciona. La restauracion deja de permitirse al alcanzar la fecha limite, aunque la limpieza fisica aun este pendiente. Los fallos de limpieza se reintentan; las referencias de ciclos protegidos siguen conservando sus PDF tras vencer la recuperacion de biblioteca.
- JSON coordina restauracion y limpieza con su cola de escritura. Prisma bloquea el documento antes de comprobar su plazo y leer sus bytes, y coordina los permanentes con el mismo bloqueo de biblioteca usado por las vinculaciones y eliminaciones. La limpieza solo completa el vencimiento tras procesar el archivo o comprobar una referencia historica.
- Los respaldos incluyen las filas de papelera y sus archivos. El importador conserva las fechas y el autor del retiro y exige los PDF de las entradas recuperables. No se ha validado una restauracion de un respaldo real de produccion en esta etapa.

API: `GET /api/fni/documents/trash?schoolId=...` y `POST /api/fni/documents/restore` con `id`, `kind` y `deletedAt`. Colegio solo consulta y recupera PDF del ciclo de su propio colegio; Fundacion y Administracion pueden recuperar permanentes. Las acciones registran `DOCUMENT_RESTORED` y los vencimientos `DOCUMENT_RECOVERY_EXPIRED` en auditoria. Pruebas compartidas en [document-recovery-cases.mjs](../server/tests/document-recovery-cases.mjs).

### No aplica documental con motivo

La migracion `20261123_document_not_applicable` crea `indicator_document_requirements`, con clave compuesta de workspace e indicador, `not_applicable`, motivo, fecha de cambio y nombre de quien lo registro. No modifica las respuestas ni los PDF existentes. Cuando no existe un registro se solicita PDF de la forma habitual.

- La marca pertenece al requisito documental de un indicador en un colegio y ciclo. No se copia a otros ciclos o colegios, no modifica las respuestas SI/NO/NA y no cambia ni aprueba la revision de Fundacion. Al calcular el formulario en la interfaz, No aplica documental dispensa la comprobacion del PDF; las respuestas siguen determinando el resultado del cuestionario.
- El motivo es obligatorio al marcar No aplica, se normalizan los espacios de los extremos y se admiten hasta 1000 caracteres. Motivo, autor y fecha son consultables en Evaluacion, Documentos, Formulario y Revision. Documentos conserva una fila aun sin PDF y separa No aplica de PDF pendiente y del conteo de archivos.
- La marca no elimina archivos. Si hay PDF activos se rechaza el cambio hasta retirarlos. Mientras existe No aplica se rechazan las cargas, vinculaciones y restauraciones en ese indicador. Papelera muestra el bloqueo; la biblioteca permanente sigue disponible para sus otros usos.
- Colegio puede cambiar el estado de su colegio cuando el ciclo y formulario admiten edicion. Fundacion y Administracion usan los mismos permisos de gestion documental vigentes. Un ciclo cerrado o archivado no permite modificar la marca ni el motivo.
- Las escrituras se hacen por un endpoint propio. Guardar respuestas antiguas o incluir un `documentRequirement` en el guardado general no modifica el estado documental. La UI conserva separadamente estos cambios ante guardados de respuestas pendientes o fallidos.
- Cada escritura compara `expectedUpdatedAt` con la version actual, usando una nueva fecha monotona. Un motivo modificado por otra persona obliga a actualizar y revisarlo antes de guardar. JSON usa la misma cola de escritura que los PDF; Prisma usa el bloqueo del workspace que ya coordina edicion de evidencias, envio y cierre. El estado y la carga concurrentes no pueden dejar No aplica junto a PDF activos.
- La API registra `DOCUMENT_REQUIREMENT_CHANGED` con el estado anterior y nuevo. Los respaldos JSON incluyen el mapa `documentRequirements`; los respaldos Prisma incluyen la nueva tabla. El importador agrega los estados por workspace, valida el motivo y rechaza conflictos con PDF o un estado mas reciente en destino. No se ha comprobado una importacion real de produccion en esta etapa.

Contrato: `PUT /api/fni/documents/requirement?schoolId=...&cycleId=...&indicatorId=...`, con `{notApplicable, reason, expectedUpdatedAt}`. El timestamp esperado es `null` para el primer registro. La respuesta entrega `documentRequirement`, que aparece tambien dentro de la respuesta del indicador al consultar el workspace. Pruebas compartidas en [document-requirement-cases.mjs](../server/tests/document-requirement-cases.mjs).

## Flujo recomendado para PostgreSQL local

1. Copiar `.env.example` a `.env`
2. Cambiar `FNI_API_STORAGE=prisma`
3. Levantar PostgreSQL con `npm run db:start`
4. Crear la base con `npm run db:migrate -- --name init`
5. Cargar datos demo con `npm run db:seed`
6. Iniciar el backend con `npm run api`

## Como cargar data despues

Tienes dos caminos segun el escenario:

- `npm run db:seed`
  - deja una base demo completa: ciclos, colegios, usuarios demo, catalogo, workspaces y datos de ejemplo
- `npm run db:import:json`
  - toma el contenido de `server/.data/db.json`
  - hace `upsert` de colegios, ciclos y catalogo base si faltan
  - sincroniza workspaces, respuestas, revisiones y submission hacia PostgreSQL
  - si encuentra PDFs embebidos como `dataUrl`, los mueve a `server/.data/documents` y guarda `doc:<id>` como referencia en la base
  - por defecto importa desde `server/.data/db.json`
  - tambien puedes pasar otra ruta: `node prisma/import-json.mjs ruta/al/archivo.json`

## Como cargar usuarios reales

Usa `npm run db:user:upsert -- --email ... --name ... --roles ...` para crear o actualizar usuarios en PostgreSQL.

Ejemplos:

- `npm run db:user:upsert -- --email admin@colegio.cl --name "Admin Colegio" --roles ADMIN --password "<tu frase unica de 15 a 128 caracteres>"`
- `npm run db:user:upsert -- --email encargado@colegio.cl --name "Encargado Colegio" --roles COLEGIO --schoolId sch_1 --password "<tu frase unica de 15 a 128 caracteres>"`
- `npm run db:user:upsert -- --email fundacion@fni.cl --name "Fundacion FNI" --roles FUNDACION,ADMIN --status ACTIVE --password "<tu frase unica de 15 a 128 caracteres>"`

Notas:

- Si el usuario es nuevo, `--password` es obligatorio.
- Si el usuario ya existe, puedes omitir `--password` para mantener la actual.
- Reemplaza el marcador de los ejemplos por una frase propia. Las claves nuevas exigen entre 12 y 128 puntos de codigo Unicode y rechazan algunas variantes obvias; se admiten espacios y no se obliga a combinar simbolos. La regla es compartida con el portal. Omitir la clave en un usuario existente conserva su acceso anterior. Ver [Seguridad y privacidad](seguridad-privacidad.md).
- Si usas rol `COLEGIO`, debes indicar `--schoolId`.

## Comandos

- `npm run db:validate`
- `npm run db:generate`
- `npm run db:start`
- `npm run db:stop`
- `npm run db:migrate -- --name init`
- `npm run db:push`
- `npm run db:seed`
- `npm run db:import:json`
- `npm run db:user:upsert -- --email ... --name ... --roles ...`
- `npm run db:studio`
- `npm run ops:backup:prisma`

## Relacion con el backend actual

- [server/api-server.mjs](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/server/api-server.mjs) soporta ambos modos de persistencia
- [server/fni-storage-prisma.mjs](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/server/fni-storage-prisma.mjs) resuelve los endpoints FNI sobre PostgreSQL
- [src/shared/fni/repository.ts](C:/Users/tokyotech/Desktop/Lunaria%20IA/BELEN%20EDUCA/fni-portal/src/shared/fni/repository.ts) mantiene el mismo contrato para el frontend

## Endpoints cubiertos por este modelo

- `GET /api/areas`
- `GET /api/indicators`
- `PUT /api/indicators/:indicatorId`
- `GET /api/fni/workspace?schoolId=...&cycleId=...`
- `PUT /api/fni/workspace/responses`
- `PUT /api/fni/workspace/reviews`
- `PUT /api/fni/workspace/submission`
- `GET /api/foundation/schools?cycleId=...`
- `GET /api/schools`
- `GET /api/cycles`
- `GET /api/management/dashboard?cycleId=...`
- `POST /api/management/cycles`
- `PUT /api/management/cycles/:cycleId`
- `POST /api/management/cycles/:cycleId/reopen`
- `POST /api/management/cycles/:cycleId/close`

## Consulta de actividad y copia protegida

La mejora local del 30 de noviembre de 2026 conserva el modelo `AuditEvent` y añade el índice compuesto `audit_events_at_id_idx` para ordenar/paginar por fecha e identificador. La migración `202611300002_activity_audit_indexes` incluye además un índice parcial por `meta.operationId` para enlazar resultados de entrega. No elimina registros existentes ni migra nombres antiguos.

`GET /api/admin/activity` filtra alcance, período y contexto antes de contar y paginar; `GET /api/admin/access-requests` consulta solicitudes de recuperación según las cuentas administrables. La auditoría completa requiere Plataforma. La copia HMAC de nuevos eventos de documento vive en el volumen de datos `audit-proof/`, fuera de PostgreSQL, y requiere conservar historial, cierre firmado y clave como una unidad. No todos los eventos transaccionales de autenticación/usuarios de Prisma pasan por esa copia. Los respaldos Prisma ahora la incluyen expresamente.

No se establece una retención nueva de auditoría. Acordar conservación, acceso, copia externa y restauración con TI antes de tratar esta etapa como un control operativo completo. Detalle y evidencia en [Actividad y seguridad](actividad-seguridad.md) y QA 46. Migración comprobada en PostgreSQL temporal, pendiente de publicación.
