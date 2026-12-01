# Actividad y seguridad

Ficha UX-ACTIVIDAD-20261130. Implementación local del 30 de noviembre de 2026; publicación e infraestructura pendientes de aprobación. Continúa el proceso de diseño, comprobación y registro de pendientes adoptado por el proyecto. No constituye una certificación ISO ni una declaración de cumplimiento legal.

## Qué resuelve

La pantalla anterior mezclaba ingresos, cambios y recuperaciones de acceso. Además, la consulta de los últimos 200 registros no permitía examinar de forma completa un período anterior. Las aperturas y descargas de PDF no se registraban.

La nueva sección separa las tareas:

| Vista | Uso y alcance |
| --- | --- |
| Actividad de colegios | Cambios guardados por cuentas con perfil Colegio: respuestas, envío y operaciones documentales. Muestra autor, última acción y cantidad de acciones del período. Ver actividad filtra y enfoca los registros dentro de este módulo; el estado y la revisión del formulario permanecen en Colegios. |
| Historial de documentos | Consulta, descarga, carga, reemplazo, desvinculación, eliminación y recuperación de PDF; filtros por cuenta/archivo, colegio, ciclo, fechas y acción. |
| Señales para revisar | Agrupaciones de actividad que ameritan revisar sus registros. No determinan intención ni ejecutan sanciones. |
| Auditoría general | Solo Administración de plataforma. Incluye actividad administrativa y solicitudes de eliminación, separadas de su resultado. |

Las solicitudes de recuperación pasan a **Accesos**. Un Administrador solo puede consultar y atender solicitudes de las cuentas Colegio que administra. Plataforma conserva el alcance general. Marcar una solicitud como atendida registra la atención; no cambia la contraseña ni demuestra por sí mismo que la persona recuperó su acceso.

## Criterios de aceptación y referencias adoptadas

La persona destinataria es el equipo administrador de Fundación que necesita revisar tareas y acciones sensibles, y la Administración de plataforma que debe revisar el conjunto de la auditoría. Se aplica el proceso de ISO 9241-210:2019 descrito en [la guía de contribución](guia-contribucion.md): partir de esa tarea, separar las vistas, definir resultados observables y registrar evidencia y pendientes.

| Resultado esperado | Comprobación y estado |
| --- | --- |
| Distinguir cambios efectivos de conexiones | Verificado en API: latidos y acciones administrativas no cuentan como trabajo de Colegio; interfaz muestra acciones del período, sin avance ni enlaces al formulario. |
| Consultar un período sin ocultar eventos por un límite previo | Verificado en JSON/PostgreSQL con 270 registros, filtrado de permisos antes de paginar y días completos de Chile. |
| Conocer actor, PDF y resultado sin exponer su contenido | Verificado en pruebas de entrega individual/conjunta, permisos, nombre tras eliminar y fallos de registro; prueba de navegador para abrir y descargar. |
| Leer en ancho reducido y operar controles con etiquetas | Inspección seleccionada de WCAG 2.2: 1.4.10 (redistribución), 2.1.1 (teclado de controles probados), 3.3.1/3.3.2 (errores/etiquetas) y 4.1.3 (marcado de estados). Revisión de lector de pantalla, foco completo y conformidad integral pendientes. |
| Proteger consultas y no ejecutar eliminaciones/descargas sin registro previo | Selección de controles de autorización, validación y registro de seguridad de OWASP ASVS 5.0.0, conforme a la guía interna. Verificado con perfiles, manipulación de parámetros y fallos inducidos; no equivale a verificar ASVS completo. |
| Que el equipo comprenda los filtros, la ausencia de actividad y las señales | Pendiente observar estas tareas con personas usuarias; la inspección técnica no sustituye esa validación. |

## Seguimiento sin inferir trabajo a partir de conexiones

El seguimiento exige un cambio guardado y un actor cuyo perfil registrado sea exclusivamente Colegio. Ingresar, mantener una sesión abierta, recibir un latido de conexión o consultar un PDF no equivale a completar tareas. Las acciones de Plataforma o Administrador, incluso al visualizar otro perfil, no se atribuyen al colegio.

Las acciones pertenecen al **período filtrado**. Esta sección no muestra pendientes, progreso ni estado actual del formulario y no enlaza a su revisión. Esas tareas se mantienen en Colegios. No se reconstruye un estado histórico del formulario. «Sin cambios registrados» tampoco demuestra que una persona no haya trabajado fuera de la plataforma.

## Registro de PDF y eliminaciones

1. La API comprueba sesión, alcance del colegio y disponibilidad del documento.
2. Antes de entregar bytes registra `DOCUMENT_VIEW_REQUESTED` o `DOCUMENT_DOWNLOAD_REQUESTED`, con identificador/nombre del PDF, cuenta real, colegio, ciclo/indicador cuando existen y un identificador de operación. Una descarga conjunta registra cada archivo con la misma operación.
3. Si no puede conservar ese registro, responde con un error temporal y no entrega el PDF. No se alteran los archivos.
4. Al terminar la respuesta HTTP agrega `DOCUMENT_TRANSFER_RESULT`. El historial presenta **Entregado por el servidor**, **Entrega interrumpida** o **Entrega sin confirmar**. El primer resultado significa que el servidor terminó de escribir su respuesta, no que la persona leyó el documento o que el navegador conservó todos los bytes.
5. Los rechazos por permisos se registran como `DOCUMENT_ACCESS_DENIED`; las referencias o archivos no disponibles como `DOCUMENT_NOT_AVAILABLE`. Ninguno entrega el PDF. Los registros antiguos `DOCUMENT_ACCESS_DENIED` con resultado `NOT_FOUND` se interpretan como archivo no disponible al consultar, sin reescribir ni volver a firmar el historial. Los contadores y filtros usan esa misma interpretación. No se promete una auditoría exhaustiva de cualquier error de infraestructura.
6. Antes de eliminar/desvincular se conserva una solicitud por archivo con su nombre e identificador. Si falla ese registro no se ejecuta la eliminación. La validación definitiva del almacenamiento conserva los bloqueos por colegio, estado y ciclos cerrados. La solicitud no acredita una eliminación: el evento posterior documenta el cambio realizado y comparte su identificador de operación.

Los nombres nuevos permanecen en el historial aunque el PDF salga de la lista. Los registros antiguos pueden carecer de nombre, colegio u otros detalles. No se inventan ni completan retroactivamente. Las operaciones existentes de respuesta/carga y algunos resultados posteriores usan un registro de mejor esfuerzo; un fallo puede dejar una solicitud sin su resultado. El aviso de salud señala incidencias de registro mientras el proceso está en ejecución.

Las cuentas que usan «Ver otro perfil» conservan su identidad real como actor, y se añade el contexto de la vista. No se registran contenido del PDF, contraseñas, cookies ni tokens en los nuevos metadatos. La interfaz limita los detalles publicados; direcciones de conexión y navegador solo se exponen a Plataforma cuando el evento los contiene. No se incorporó geolocalización ni seguimiento fuera del portal.

La edición opcional de la demo local agrega `profilePreview.allowChanges` al contexto, junto a rol/colegio; el actor y sus roles reales permanecen. Las cargas y cambios que hace el dueño desde una vista Colegio no cuentan como actividad guardada de una cuenta Colegio. Esta opción está limitada por entorno y por operación; en producción las vistas siguen siendo de consulta. Alcance y comprobaciones en [QA 49](qa-manual-checklist.md#49-edición-opcional-desde-otro-perfil-en-la-demo).

La consulta del propio historial conserva vista, período, colegio/ciclo, acción filtrada, indicador de búsqueda aplicada y página. Se muestra una frase como «Emanuel consultó la actividad de colegios con filtro de Casa Central». El colegio en ese evento es un **filtro de consulta**, no un formulario abierto. No se guarda el texto libre buscado. Ver detalle muestra información de la acción; identificadores y dirección de conexión quedan dentro de Datos técnicos, solo para Plataforma. Cuando un filtro no quedó registrado en un evento anterior, se indica esa ausencia.

## Consulta histórica y permisos

`GET /api/admin/activity` filtra permisos, período y contexto antes de contar y paginar. En PostgreSQL usa consultas parametrizadas, no una lista recortada en el navegador. En JSON se conserva el historial sin el antiguo recorte automático a 500 eventos; su crecimiento requiere seguimiento y una política de conservación.

Las fechas incluyen días completos de `America/Santiago`, incluidos cambios de horario. Por defecto se consultan siete días; cada consulta admite hasta aproximadamente un año. Se pueden escoger períodos anteriores. Los resúmenes corresponden a los mismos filtros que los registros; cada PDF de una descarga conjunta cuenta como una solicitud, no como una operación independiente de la persona.

Plataforma puede consultar la auditoría general. Se conserva la regla previa de Administrador: sus propios eventos y los de actores sin perfil Admin/Plataforma; los eventos de otros administradores quedan para Plataforma. Colegio y Fundación no acceden a esta sección. Los controles se aplican también en el servidor. El endpoint anterior `/api/admin/audit` se mantiene por compatibilidad con su límite anterior; la pantalla nueva no depende de él.

## Señales iniciales

Se evalúan ventanas móviles de diez minutos dentro del período seleccionado:

| Señal | Criterio inicial |
| --- | --- |
| Descargas numerosas | Solicitudes de descarga de al menos 20 PDF distintos por cuenta. |
| Varias eliminaciones | Eliminación de al menos 5 documentos distintos por cuenta. |
| Bloqueos por permisos repetidos | Al menos 5 accesos a documentos bloqueados por permisos por cuenta. Los archivos no disponibles, incluidos los del formato anterior, no participan. |

Repetir una descarga del mismo documento no aumenta el número de archivos distintos. Un trabajo autorizado, por ejemplo una descarga conjunta, también puede activar una señal. **TI debe validar los criterios con el uso real.** Son consultas calculadas al abrir la vista, no un servicio de notificaciones, una investigación formal ni un registro persistente de casos atendidos. No envían correos ni bloquean cuentas automáticamente.

Ver registros limita la consulta a la cuenta exacta, las acciones del criterio y el intervalo exacto que originó la señal. No se mezcla con el resto de sus operaciones del día. El servidor valida el intervalo dentro del período elegido y menor de diez minutos, manteniendo permisos y paginación. La interfaz muestra el filtro de señal y permite volver a Señales. Cambiar otros filtros retira ese contexto para evitar filtros ocultos.

## Copia local con verificación de integridad

Los eventos nuevos que pasan por `recordAuditEvent` se escriben primero en `<FNI_API_DATA_DIR>/audit-proof/` y después en el almacenamiento de consulta. La copia encadena registros con HMAC-SHA256 y conserva un cierre firmado con el número de entradas y la última firma. Se detectan alteraciones de contenido, líneas incompletas y recortes del final al verificar. Los permisos solicitados son 0700 para la carpeta y 0600 para los archivos en sistemas que los aplican; los permisos efectivos de Windows requieren revisar sus ACL.

Los tres archivos —`events.jsonl`, `checkpoint.json` e `integrity.key`— forman una unidad. La clave no se muestra en el portal y debe protegerse como un secreto. Las cuentas del portal no tienen una acción para modificar o vaciar el historial. La implementación serializa escrituras de **un solo proceso API**; no está preparada para varias réplicas escribiendo el mismo volumen.

Límites que deben conservarse explícitos:

- La copia local no impide que alguien con control total del servidor sustituya los archivos y su clave. Se requiere copia externa con control de acceso separado, validación periódica y permisos restringidos en la base. Es una tarea pendiente con TI, no una protección ya comprobada en Hostinger.
- La copia no es una segunda base de consulta ni se reconcilia automáticamente con PostgreSQL. Una escritura puede estar en la copia y faltar en la consulta si falla el segundo paso. Una incidencia exige revisar ambos registros.
- Algunos eventos transaccionales de autenticación y gestión de usuarios de Prisma se escriben directamente en PostgreSQL y no pasan por esta copia. No se afirma que toda la auditoría histórica esté firmada.
- La verificación de inicio rechaza una copia dañada. No eliminar la clave o el historial para intentar recuperar el servicio: conservar evidencia y restaurar una unidad consistente desde un respaldo verificado.
- Los eventos y nombres de archivo también son datos que requieren acceso limitado y un plazo de conservación aprobado. No se ha establecido un plazo nuevo ni una limpieza automática de estos registros.
- No se puede identificar con certeza a la persona si comparte su cuenta, registrar descargas fuera de FNI o seguir el uso posterior de un PDF. Los enlaces antiguos a archivos externos requieren migración al almacenamiento controlado para disponer de esta trazabilidad.

## Publicación y operación pendientes

Antes de publicar, seguir [Despliegue](deployment.md) con aprobación de la versión, respaldo conjunto de PostgreSQL y documentos, aplicación de todas las migraciones pendientes y comprobación de archivos anteriores. La migración nueva `202611300002_activity_audit_indexes` solo agrega índices para período/paginación y resultados de transferencia.

El volumen persistente debe incluir `audit-proof/`. El respaldo JSON copia el directorio de datos completo y el respaldo Prisma incorpora explícitamente la copia de auditoría. Para obtener un conjunto consistente, detener las escrituras de la API durante la copia o utilizar una instantánea coherente; copiar una carpeta mientras se escribe no garantiza consistencia. Respaldar los tres archivos juntos y proteger el destino. Un respaldo lógico de la aplicación no sustituye el respaldo del motor.

Pendiente con Fundación/TI: responsables de revisión e incidentes, criterios de señales, conservación/depuración, permisos de base y volumen, copia externa, restauración de producción, capacidad y monitoreo de crecimiento. Se conserva la revisión con personas usuarias y la evaluación completa de accesibilidad. La demostración local lleva un aviso explícito de datos de prueba; no representa actividad real de los colegios.

## Validación

La primera entrega se registra en **QA 46** y los ajustes derivados de la revisión del usuario en **QA 47** de [la pauta manual](qa-manual-checklist.md). Las pruebas de API usan entornos JSON y PostgreSQL independientes, con datos ficticios, sin conectarse a Hostinger. Los controles técnicos y el ensayo de demostración no cierran los puntos pendientes de validación humana y publicación del plan original de Documentos.
