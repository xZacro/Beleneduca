# Checklist de QA manual

Esta lista sirve para validar el proyecto en navegador antes de subir cambios.  
Está pensada para usarla con el frontend en `npm run dev` y la API en `npm run api`.

Las [referencias adoptadas y los estados de verificacion](guia-contribucion.md#criterios-de-desarrollo-adoptados) orientan esta revision. La seccion 11 contiene los criterios iniciales de Documentos y la seccion 12 registra la primera evaluacion. Una casilla sin marcar sigue pendiente.

## 1. Preparacion

- [ ] Levantar la API local con `npm run api`.
- [ ] Levantar el frontend con `npm run dev`.
- [ ] Confirmar que `VITE_API_BASE=/api` este configurado en `.env.local`.
- [ ] Si se quiere probar Prisma, verificar `FNI_API_STORAGE=prisma` y tener la base preparada con `npm run db:seed`.
- [ ] Usar cuentas y PDF ficticios en un entorno de prueba aislado. Tomar las cuentas de los fixtures locales, sin incluir contrasenas ni datos personales en la evidencia.
- [ ] Registrar version, rol y proveedor de almacenamiento. Distinguir mock, API JSON, API Prisma y produccion al informar resultados.

## 2. Login y acceso

- [ ] Abrir `/login` y confirmar que la pantalla carga sin errores.
- [ ] Iniciar sesion con una cuenta de prueba de Administrador de plataforma.
- [ ] Iniciar sesion con una cuenta de prueba de Administrador.
- [ ] Iniciar sesion con una cuenta de prueba de Fundacion.
- [ ] Iniciar sesion con una cuenta de prueba de Colegio.
- [ ] Validar que cada rol cae en su home correcto al entrar.
- [ ] Cerrar sesion y confirmar que vuelve a login.
- [ ] Intentar entrar a una ruta protegida sin sesion y confirmar redireccion a login.

## 3. Flujos comunes

- [ ] Abrir `Mi cuenta` o `Seguridad` desde el menu y confirmar acceso segun rol.
- [ ] Cambiar contrasena propia y verificar que el sistema acepta la accion.
- [ ] Intentar cambiar contrasena con datos invalidos y confirmar validacion visible.
- [ ] Refrescar la pagina en una ruta interna y confirmar que no se rompe el estado.
- [ ] Revisar que el menu lateral o superior muestre solo opciones del rol activo.

## 4. Colegio

- [ ] Entrar con un usuario de colegio.
- [ ] Verificar que el dashboard muestra el estado del ciclo actual.
- [ ] Abrir la pagina de evaluacion.
- [ ] Responder preguntas visibles y guardar cambios.
- [ ] Confirmar que preguntas ocultas no afectan el guardado.
- [ ] Adjuntar un documento PDF desde Evaluacion, dentro de un indicador.
- [ ] Descargar el documento adjunto.
- [ ] Eliminar un PDF propio del ciclo y confirmar que desaparece del indicador y deja de descargarse.
- [ ] Consultar el mismo indicador en Documentos y comprobar que muestra los mismos archivos.
- [ ] Vincular un documento permanente al indicador y comprobar que retirarlo del ciclo conserva el PDF en la biblioteca del colegio.
- [ ] Intentar entrar a pantallas de admin o fundacion y confirmar acceso denegado.

## 5. Fundacion

- [ ] Entrar con un usuario de fundacion.
- [ ] Abrir el dashboard y revisar indicadores generales.
- [ ] Abrir la lista de colegios.
- [ ] Cambiar entre vista de cards y tabla.
- [ ] Filtrar por busqueda, estado, porcentaje y bloqueados.
- [ ] Cambiar de ciclo y confirmar que la URL refleja el `cycleId`.
- [ ] Abrir un colegio en formulario.
- [ ] Revisar documentos del colegio.
- [ ] Abrir la revision del colegio y confirmar estado, observaciones y envio.
- [ ] Entrar al catalogo y revisar el detalle de un indicador.
- [ ] Intentar entrar a rutas de admin y confirmar acceso denegado.

## 6. Admin

- [ ] Entrar con una cuenta de prueba de Administrador.
- [ ] Abrir el dashboard administrativo.
- [ ] Revisar la lista de usuarios.
- [ ] Crear o editar un usuario de prueba de Colegio.
- [ ] Resetear la contrasena de un usuario de Colegio.
- [ ] Comprobar que no puede modificar cuentas de administradores ni de Fundacion.
- [ ] Abrir sesiones activas y confirmar que se listan correctamente.
- [ ] Abrir auditoria y confirmar que hay eventos.
- [ ] Abrir gestion de ciclos y probar las acciones permitidas. Comprobar que no puede reabrir un ciclo.
- [ ] Intentar entrar a rutas de colegio o fundacion sin el contexto esperado y confirmar que el acceso sigue acotado por rol.

### Administrador de plataforma

- [ ] Entrar con una cuenta de prueba de Administrador de plataforma y comprobar el acceso a `/platform`.
- [ ] Gestionar usuarios y perfiles internos segun sus permisos.
- [ ] Comprobar la proteccion del ultimo Administrador de plataforma activo.
- [ ] Reabrir un ciclo con motivo obligatorio y comprobar su registro en auditoria.
- [ ] Verificar que un Administrador comun no puede ejecutar esas acciones mediante solicitudes directas a la API.

## 7. Validaciones tecnicas

- [ ] Probar que un 404 o ruta desconocida redirige a la aplicacion.
- [ ] Verificar que el cargado diferido de pantallas muestra un estado de carga legible.
- [ ] Confirmar que los mensajes de error de API se muestran en pantalla.
- [ ] Revisar que los formularios no se rompan con entradas vacias o incompletas.
- [ ] Validar que los estados vacios se vean claros y comprensibles.
- [ ] Probar la app en ancho de escritorio y en una vista angosta para revisar responsividad basica.

## 8. Criterio de salida

- [ ] Ningun flujo critico queda bloqueado.
- [ ] Ninguna ruta protegida permite acceso indebido.
- [ ] CRUD y descargas principales responden correctamente.
- [ ] No aparecen errores visibles en consola del navegador al completar los flujos principales.

## 9. Registro de hallazgos

Usa este formato para documentar cada problema:

- Fecha:
- Identificador de la mejora y criterio relacionado:
- Rol:
- Ruta:
- Entorno, almacenamiento y version probada:
- Metodo de comprobacion:
- Resultado esperado:
- Resultado real:
- Estado del criterio (Verificado / Pendiente / No aplicable, con motivo):
- Severidad:
- Evidencia:
- Siguiente accion:

## 10. Orden recomendado

1. Login y acceso.
2. Flujos comunes.
3. Colegio.
4. Fundacion.
5. Admin y Administrador de plataforma.
6. Validaciones tecnicas.

Con esta lista puedes hacer una pasada rapida de QA manual y detectar fallos funcionales, de permisos o de UX antes de abrir un PR.

## 11. Criterios para las mejoras de documentos

Seleccionar los casos afectados por cada mejora. Estos criterios guian la implementacion y su comprobacion. La lista no equivale a una evaluacion completa de los estandares.

### Uso y claridad

Las siguientes comprobaciones aplican los principios de diseno centrado en las personas de ISO 9241-210 al recorrido de FNI.

- [ ] U1. La persona identifica colegio, ciclo, indicador y origen de cada PDF. Encuentra los mismos archivos al pasar de Evaluacion a Documentos, formulario o revision, segun su rol.
- [ ] U2. Cada fila ofrece descarga individual sin seleccionar una casilla. Descargar seleccionados entrega un PDF si hay uno y agrupa los archivos si hay varios. El nombre de la accion es comprensible sin conocer el formato de compresion.
- [ ] U3. La seleccion multiple indica cuantos archivos se seleccionaron y permite actuar sobre todos los permitidos. Las acciones no disponibles explican el motivo.
- [ ] U4. Eliminar identifica los archivos y explica el efecto antes de confirmar. Para un permanente, diferencia retirar su uso en un ciclo de eliminarlo de la biblioteca y muestra los usos afectados. Cancelar conserva los archivos y la seleccion.
- [ ] U5. Si se ofrece Deshacer, restaura realmente los archivos y sus asociaciones. Mostrar el boton en el mock no prueba la recuperacion en el servidor.
- [ ] U6. Subir conserva el nombre original, informa progreso, exito o error y permite reintentar sin duplicar los PDF ya cargados.
- [ ] U7. No aplica se asigna al indicador o requisito correspondiente, requiere motivo y se distingue de no haber cargado archivos.
- [ ] U8. Una persona de Colegio o Fundacion realiza la tarea con documentos ficticios. Registrar si la completa, donde duda, que ayuda necesita y que ajuste se propone, cuando se pueda realizar esta revision con usuarios.

### Accesibilidad

La referencia es [WCAG 2.2](https://www.w3.org/TR/WCAG22/) con AA como objetivo. Registrar navegador y tecnologia de apoyo utilizada.

- [ ] A1. Operar filtros, seleccion, carga, descarga y dialogos con teclado, sin trampas. Revisar orden y retorno del foco. Criterios 2.1.1, 2.1.2 y 2.4.3.
- [ ] A2. El foco es visible y no queda completamente tapado. Criterios 2.4.7 y 2.4.11.
- [ ] A3. Con lector de pantalla, comprobar nombres, roles y estados de controles. Identificar accion y documento. Criterio 4.1.2.
- [ ] A4. Comprobar anuncios de carga, seleccion y resultado cuando corresponda, sin mover el foco al mensaje. Criterio 4.1.3.
- [ ] A5. Mostrar instrucciones y asociar errores con los campos correspondientes. Criterios 3.3.1 y 3.3.2.
- [ ] A6. Medir contraste del texto, incluidos errores y acciones, segun umbrales y excepciones del criterio 1.4.3.
- [ ] A7. Probar redistribucion a 320 pixeles CSS de ancho o su equivalente con zoom, conservando informacion y funciones. Considerar excepciones del criterio 1.4.10.

### Seguridad y conservacion de evidencias

Las referencias seleccionadas de ASVS 5.0.0 se encuentran en [V8 Autorizacion](https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x17-V8-Authorization.md) y [V5 Manejo de archivos](https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x14-V5-File-Handling.md).

- [ ] S1. Registrar los permisos por rol, colegio, ciclo y accion. Probar directamente en la API lectura, carga, descarga, vinculacion y eliminacion con acceso permitido y denegado, incluyendo identificadores de otro colegio y ausencia de sesion. ASVS 5.0.0, 8.1.1, 8.2.1, 8.2.2 y 8.3.1.
- [ ] S2. Documentar y comprobar tipos y tamanos permitidos. Probar archivo valido, limite de tamano, exceso de tamano, extension y contenido discordantes y PDF invalido. ASVS 5.0.0, 5.1.1, 5.2.1 y 5.2.2. Registrar por separado la decision y el estado de analisis antimalware, requisito 5.4.3.
- [ ] S3. Comprobar que el nombre original se presenta de forma segura y no permite elegir rutas del servidor ni alterar las cabeceras de descarga. ASVS 5.0.0, 5.3.2, 5.4.1 y 5.4.2.
- [ ] S4. Comprobar las reglas propias de FNI. Los ciclos cerrados conservan sus evidencias y versiones, retirar un vinculo no borra el permanente y las operaciones relevantes quedan trazables. Registrar el resultado con JSON o Prisma segun lo probado.

## 12. Primera evaluacion de Documentos

Este registro conserva la evaluacion anterior al primer ajuste. El avance posterior se registra en la seccion 13.

### Ficha DOC-01

- Fecha de inicio y evaluacion inicial, 22 de noviembre de 2026.
- Persona y tarea, usuarios de Colegio y Fundacion que cargan, consultan y revisan varios PDF de un indicador sin perder evidencias de otros ciclos.
- Alcance, Evaluacion, Documentos del colegio, formulario y revision de Fundacion, biblioteca permanente y API que atiende esas pantallas. Probar las acciones administrativas solo donde sus permisos las habiliten.
- Caso de aceptacion, un colegio ficticio A y un indicador con dos PDF permanentes vinculados y tres PDF propios del ciclo. Los cinco aparecen en el mismo indicador, con origen y nombre identificables, en todas las pantallas correspondientes. Otro colegio no accede a ellos.
- Reglas de aceptacion adicionales, descarga individual y multiple segun U2, eliminacion segun U3-U5 y ciclos cerrados segun S4. Se conservan los archivos originales y las versiones usadas en ciclos anteriores.
- Referencias, principios generales de ISO 9241-210:2019 y seleccion de criterios WCAG 2.2 y ASVS 5.0.0 de la seccion 11.
- Version inspeccionada, base `84dd7042aa04` con cambios locales sin commit. Los resultados describen esa copia de desarrollo y no confirman el estado de produccion.
- Metodo ejecutado, inspeccion de componentes y pruebas HTTP existentes con `npm run test:api`, almacenamiento JSON temporal y PDF ficticios.
- Resultado de la ejecucion automatizada, **18 pruebas aprobadas y 0 fallidas**. No se ejecuto la suite Prisma ni una sesion manual de accesibilidad para esta evaluacion.

La vista previa interactiva de Documentos contiene acciones simuladas. Sirve para discutir el diseno y no demuestra carga, descarga, eliminacion o recuperacion reales. Las comprobaciones pendientes siguientes corresponden a la aplicacion y sus servicios.

| Comprobacion | Estado | Evidencia y alcance | Siguiente accion |
| --- | --- | --- | --- |
| Dos PDF propios del ciclo en un indicador | Verificado | Prueba HTTP en [api.test.mjs](../server/tests/api.test.mjs), caso `documentos PDF se suben, descargan y eliminan individualmente`. Comprueba dos altas, nombre del primer archivo, listado de ambos, bytes de descarga, eliminacion de uno, permanencia del otro y 404 al descargar el eliminado. Solo API JSON. | Comprobar el recorrido completo en navegador y con Prisma. |
| Lectura de workspace de otro colegio | Verificado | Caso `colegio solo puede acceder a su propio workspace`. La API devuelve 200 para el propio y 403 para el otro. Evidencia parcial para S1, limitada a ese recurso y ese rol. | Ampliar a las acciones de archivos e identificadores ajenos. |
| Rechazo de archivo de texto | Verificado | Caso `rechaza archivos que no sean PDF en la subida de documentos`. Un `.txt` con contenido de texto recibe 400. Evidencia parcial de S2. | Comprobar los limites, contenido discordante, PDF invalido y tratamiento de archivos maliciosos. |
| Escenario completo de dos permanentes y tres PDF del ciclo | Pendiente | No se ejecuto el recorrido real entre las pantallas para esta evaluacion. | Probar con cuentas de Colegio y Fundacion, incluyendo biblioteca y versiones. |
| Acceso directo a documentos de otro colegio y sin sesion | Pendiente | La prueba de workspace anterior no comprueba cada operacion de archivos. | Ejecutar S1 para las acciones de documentos en ambos proveedores. |
| Acciones y confirmaciones consistentes | Pendiente | La inspeccion de [EvidenceFileList](../src/shared/fni/EvidenceFileList.tsx), [IndicatorEvidence](../src/shared/fni/IndicatorEvidence.tsx) y [CycleEvidenceList](../src/shared/fni/CycleEvidenceList.tsx) encuentra `Quitar` y confirmacion nativa. | Aplicar la propuesta de mensajes y acciones al recorrido completo y comprobar U1-U4. |
| Eliminar permanentes desde la biblioteca y deshacer | Pendiente | [PermanentDocuments](../src/shared/fni/PermanentDocuments.tsx) ofrece carga e historial. Estas acciones del mock aun requieren implementacion real. | Definir y conectar operaciones, permisos, usos afectados y recuperacion antes de verificarlas. |
| Descarga multiple y No aplica | Pendiente | Propuestas presentes en el mock, sin comprobacion en el recorrido real. | Implementar donde corresponda y comprobar U2, U3 y U7. |
| Teclado, foco, lector de pantalla, contraste y redistribucion | Pendiente | No se realizaron A1-A7 en esta evaluacion. | Ejecutar la revision manual sobre las pantallas implementadas. |
| Seguridad de nombres y conservacion de ciclos cerrados | Pendiente | No se verificaron S3 ni S4 para el escenario completo en esta evaluacion. | Ejecutar casos de seguridad y persistencia con el almacenamiento que se desplegara. |
| Revision de la tarea con usuarios | Pendiente | No se observo una sesion de uso real para DOC-01. | Probar el recorrido implementado con una persona de Colegio o Fundacion y registrar dificultades. |

La primera implementacion priorizada fue unificar las acciones y mensajes del indicador en las pantallas que comparten evidencias, para continuar despues con el resto de DOC-01.

## 13. Seguimiento DOC-01, acciones y confirmaciones

Actualizacion del 22 de noviembre de 2026 sobre la misma base con cambios locales, antes de publicar. Se implementaron acciones compartidas para ver y descargar PDF y una confirmacion comun con archivo, colegio, ciclo, indicador y efecto de la accion. Los archivos del ciclo muestran Eliminar. Los permanentes vinculados muestran Desvincular del ciclo.

### Comprobaciones realizadas

| Comprobacion | Estado | Evidencia y alcance |
| --- | --- | --- |
| Acciones comunes en las cinco pantallas | Verificado | Navegador integrado con API JSON local. Evaluacion y Documentos de Colegio, Documentos de Fundacion, formulario y revision muestran los mismos cinco PDF ficticios y las acciones correspondientes. Se abrieron y cancelaron las confirmaciones en esas pantallas. |
| Descarga individual sin seleccion | Verificado | Descarga real de `Acta de difusión de prueba.pdf` desde Evaluacion. La API conserva los bytes y el nombre, incluidos caracteres Unicode, en documentos del ciclo y permanentes. El enlace Ver PDF conserva la respuesta para visualizacion. Parte individual de U2. |
| Desvincular conserva el permanente | Verificado | Nueva prueba HTTP `descargar y desvincular un permanente conserva el archivo en la biblioteca` en [api.test.mjs](../server/tests/api.test.mjs). Desaparece el vinculo, su descarga devuelve 404 y el permanente sigue listado y descargable con sus bytes originales. Solo API JSON. Parte de U4 y S4. |
| Cancelar, Escape y foco del dialogo | Verificado | Navegador con teclado en Evaluacion. El foco inicial queda en Cancelar, Tab y Shift+Tab recorren los dos botones dentro del dialogo y Escape devuelve el foco al boton de origen. Cancelar y Escape conservan el PDF. Parte de A1 y A2, limitada a esta confirmacion. |
| Confirmacion en pantalla pequena | Verificado | Dialogo de permanente probado a 320 pixeles CSS de ancho. Contenido y botones quedan dentro del dialogo, sin desborde horizontal. Parte de A7, limitada a esta confirmacion. |
| Descargas con acceso denegado | Verificado | Pruebas HTTP de descargas con `download=true` en documentos del ciclo y permanentes. Sin sesion devuelve 401, con otro colegio devuelve 403. Parte de S1, limitada a lectura de esos archivos en JSON. |
| Comprobaciones automatizadas | Verificado | `npm run lint`, `npm run build` y `npm run test:api` aprobados. La suite API tiene 19 pruebas aprobadas y 0 fallidas. No se modificaron modelos ni migraciones en este ajuste. |

La consulta del escenario de dos permanentes y tres PDF del ciclo se verifico entre pantallas. La cobertura completa de DOC-01 sigue pendiente, incluyendo las siguientes comprobaciones e implementaciones.

- Eliminacion de permanentes desde la biblioteca, operaciones multiples y recuperacion real si se ofrece Deshacer.
- Descarga multiple y estado No aplica del requisito.
- Resto de permisos de archivos, pruebas de carga y seguridad de nombres, conservacion de versiones y ciclos cerrados, con Prisma para la persistencia real.
- Revision completa con lector de pantalla, contraste, mensajes y redistribucion en todas las pantallas. Este ajuste no verifica toda WCAG AA.
- Casos manuales de error y reintento de la confirmacion, y foco tras eliminar el ultimo archivo de una fila que desaparece. El dialogo mantiene errores para reintentar y tiene un destino alternativo de foco, pero estos casos requieren comprobacion en navegador.
- Observacion de la tarea con una persona de Colegio o Fundacion.

El siguiente punto es llevar las operaciones multiples a las pantallas reales, con seleccion visible, descarga segun la cantidad de archivos y una confirmacion que explique el efecto sobre todos los seleccionados.

## 14. Seguimiento DOC-01, simplificacion de las filas

Ajuste del 22 de noviembre de 2026, solicitado tras revisar la cantidad de botones por archivo. Se aplica a los componentes compartidos de evidencias y biblioteca permanente en la copia local de desarrollo.

- El nombre del archivo abre el PDF. Descargar permanece visible y funciona sin seleccion previa.
- Un menu de tres puntos agrupa Reemplazar y Eliminar para un PDF del ciclo, Desvincular del ciclo para una evidencia permanente y Subir nueva version donde ese permiso ya existe en la biblioteca. El menu se omite cuando no hay acciones disponibles.
- Verificado en navegador con JSON y los cinco PDF ficticios de DOC-01, usando Formulario y Documentos de Fundacion y la biblioteca permanente. Las filas se comparten con Evaluacion y Revision, sin modificar sus permisos.
- Verificados apertura con teclado, flechas, Escape y retorno del foco al boton de tres puntos. Abrir Eliminar o Desvincular conserva la confirmacion contextual y Cancelar vuelve al boton de origen. No se elimino ningun PDF durante esta revision visual.
- Verificada la apertura del selector de Reemplazar para un solo archivo. No se ejecuto un nuevo reemplazo en esta revision.
- Verificado el menu dentro de la tabla y a 320 pixeles CSS. No queda recortado por el contenedor. Las filas estrechas pasan las acciones debajo del nombre y conservan legibles los nombres largos.
- `npm run lint` y `npm run build` aprobados. El cambio afecta al frontend, sin cambios de API o persistencia. No se repitio la suite API de la seccion 13.

La seleccion y las operaciones multiples siguen como siguiente punto. Este ajuste visual no cambia los pendientes de la seccion 13 ni constituye una verificacion completa de accesibilidad.

## 15. Seguimiento DOC-01, seleccion y operaciones multiples

Implementacion del 22 de noviembre de 2026 en la copia local de desarrollo, sobre la misma base con cambios sin commit. Incluye frontend, API y almacenamiento JSON y Prisma. No se publicaron cambios en el servidor.

### Comportamiento implementado

- Seleccion por indicador en Evaluacion de Colegio, Formulario y Revision de Fundacion. En Documentos de Colegio y Fundacion, la seleccion abarca los archivos visibles de distintos indicadores del mismo colegio y ciclo.
- Casillas por PDF, Seleccionar todos, cantidad seleccionada y Cancelar seleccion. Al cambiar los archivos visibles por filtros o contexto, se limpia la seleccion. Las acciones colectivas aparecen al seleccionar, conservando la descarga individual y el menu por archivo.
- Descargar seleccionados entrega un PDF cuando se selecciona uno y un paquete ZIP cuando se seleccionan varios. El boton conserva su nombre independientemente del formato. Los nombres repetidos se distinguen dentro del paquete, manteniendo los nombres originales guardados en FNI.
- Eliminar seleccionados abre una confirmacion con todos los archivos y su efecto. Los propios del ciclo se eliminan y los permanentes seleccionados se desvinculan, conservando el archivo en la biblioteca y sus otros usos. La API aplica todos los cambios de metadatos en una sola operacion o los rechaza completos si la seleccion ya no es valida.
- La biblioteca permanente admite descarga multiple de versiones actuales. Las versiones anteriores conservan su descarga individual. La eliminacion fisica desde la biblioteca sigue pendiente y no se ofrece en esta etapa.
- La barra de seleccion permanece visible al desplazar bloques anchos y fluye con el contenido en bloques estrechos. En Revision, los PDF ocupan una seccion completa debajo de los datos y controles del indicador para disponer de espacio suficiente.
- Limites comunes en [documentBatchRules.json](../src/shared/fni/schema/documentBatchRules.json), hasta 50 documentos por operacion y 100 MB de contenido por descarga conjunta. La API comprueba permisos de cada archivo y valida toda la seleccion antes de generar la descarga. La eliminacion respeta colegio, ciclo y estado de envio, registrando cada accion con un identificador de lote compartido.

### Evidencia de verificacion

| Comprobacion | Estado | Evidencia y alcance |
| --- | --- | --- |
| API JSON y seguridad del paquete | Verificado | `npm run test:api`, 24 pruebas aprobadas. Los casos de [document-batch-cases.mjs](../server/tests/document-batch-cases.mjs) comprueban PDF unico, paquete multiple, nombres repetidos, acceso sin sesion y entre colegios, seleccion invalida, archivos de otro ciclo o ausentes, envio, cierre y eliminacion conjunta. [document-batches.test.mjs](../server/tests/document-batches.test.mjs) comprueba nombres de extraccion seguros y limite total. |
| API Prisma | Verificado | `node --test server/tests/api-prisma-smoke.mjs`, 13 pruebas aprobadas, incluyendo los mismos casos de lote. Se creo una base PostgreSQL temporal independiente, se aplicaron migraciones y semilla y se detuvo el servicio al terminar. Sin cambios de modelo o migracion en este punto. |
| Cambios completos y permanentes conservados | Verificado | En ambos proveedores, una seleccion con archivos ajenos o ausentes no elimina los validos. La eliminacion valida modifica dos indicadores, conserva un PDF no seleccionado, mantiene el permanente descargable y conserva su vinculo de otro ciclo. Se verifican tres eventos con el mismo identificador de lote. |
| Descargas reales en navegador | Verificado | Navegador integrado con API JSON aislada y PDF ficticios. Se descargo un PDF individual, un paquete con dos archivos de distintos indicadores y otro con dos permanentes. Los paquetes guardados se abrieron y se comprobaron los nombres y el contenido PDF. |
| Seleccion, filtros y confirmacion | Verificado | En Documentos de Fundacion se seleccionaron seis PDF de dos indicadores. Cambiar y retirar el filtro limpio la seleccion, sin recuperar selecciones ocultas. Cancelar la confirmacion mantuvo los seis seleccionados. Evaluacion y Documentos de Colegio, Formulario y Revision de Fundacion muestran las acciones comunes. |
| Desvinculacion multiple en la interfaz | Verificado | Se desvincularon dos permanentes ficticios desde Documentos de Fundacion. El ciclo paso de seis a cuatro PDF, se limpio la seleccion y se mostro el resultado. Los dos PDF permanecieron en la biblioteca y se descargaron juntos. Sus vinculos de prueba se restauraron desde Formulario. |
| Teclado y movil | Verificado | En la confirmacion de seis archivos se comprobaron Tab, foco en el listado desplazable, Escape y retorno al boton de origen. A 320 pixeles CSS, la barra y la confirmacion quedan dentro de la pantalla. Se corrigio la columna estrecha de Revision y se comprobaron de nuevo sus casillas y confirmacion. Alcance parcial de A1, A2 y A7. |
| Codigo y compilacion | Verificado | `npm run lint` y `npm run build` aprobados. No se observaron errores de consola en el recorrido manual. |

Quedan pendientes la prueba manual de confirmacion de eliminacion fisica de PDF y sus casos de error y reintento en navegador. Su comportamiento de servidor esta comprobado con ambos proveedores. Tambien siguen pendientes la eliminacion desde la biblioteca, una recuperacion real si se ofrece Deshacer, el estado No aplica documental y la evaluacion completa con lector de pantalla y usuarios.

El siguiente punto de documentos es definir e implementar la eliminacion de permanentes desde la biblioteca, mostrando sus usos y conservando las evidencias de ciclos cerrados. La adopcion de estandares continua limitada a los criterios y entornos comprobados.

## 16. Seguimiento DOC-01, eliminacion de la biblioteca permanente

Revision retomada el 23 de noviembre de 2026 despues de la pausa solicitada. Implementacion local sin publicar, con cambios de interfaz, API, almacenamiento JSON y Prisma y la migracion `20261122_permanent_library_deletion`. El avance vigente se mantiene en [Avance de Documentos](avance-documentos.md); las secciones anteriores son registros historicos.

### Comportamiento implementado

- El menu de cada permanente permite Eliminar, incluidas versiones anteriores. La seleccion multiple de versiones actuales ofrece Eliminar seleccionados y abre la misma confirmacion de usos.
- La confirmacion identifica colegio, nombres y versiones y consulta los ciclos e indicadores donde se usa cada documento. Explica los usos que se retiraran de ciclos abiertos y las evidencias que se conservaran en ciclos cerrados, ademas de indicar que no hay recuperacion desde la plataforma.
- Eliminar retira los documentos de la biblioteca, sus descargas directas y las nuevas vinculaciones. Conserva los metadatos de versiones y los PDF que siguen referenciados como evidencia historica. Los archivos fisicos sin referencias se limpian; la eliminacion no promueve automaticamente versiones anteriores.
- La API comprueba nuevamente los usos y la proteccion de los ciclos dentro de la escritura. Si cambiaron desde la consulta, rechaza la confirmacion anterior sin cambios parciales. Una nueva vinculacion se coordina con la eliminacion en ambos proveedores.
- La consulta previa fallida mantiene bloqueada la eliminacion y ofrece Actualizar confirmacion. Los errores de conexion no muestran rutas tecnicas. Tras un error al confirmar se descarta la consulta previa, obligando a consultar el estado antes de reintentar.

### Evidencia de verificacion

| Comprobacion | Estado | Evidencia y alcance |
| --- | --- | --- |
| API JSON y Prisma | Verificado | Antes de la pausa finalizaron `npm run test:api`, 28 pruebas aprobadas, y `node --test server/tests/api-prisma-smoke.mjs`, 17 aprobadas sobre PostgreSQL temporal independiente. Se aplicaron las migraciones y se detuvo ese servicio. Los cuatro casos compartidos de [permanent-deletion-cases.mjs](../server/tests/permanent-deletion-cases.mjs) se ejecutan en ambos proveedores. No se repitieron las suites al retomar porque los ajustes posteriores fueron de interfaz y documentacion. |
| Conservacion y limpieza fisica | Verificado | Las pruebas HTTP comprueban bytes conservados en dos ciclos cerrados, retirada de biblioteca y usos abiertos, bloqueo de reutilizacion y descarga directa, limpieza fisica del archivo sin usos y limpieza del ultimo vinculo de un retirado tras reapertura expresa. Tambien verifican que una version anterior no se promueva automaticamente. |
| Autorizacion, cambios concurrentes y auditoria | Verificado | Sin sesion devuelve 401; Colegio recibe 403 en consulta previa y eliminacion; seleccion de otro colegio recibe 409. Nuevas vinculaciones o cierres invalidan la confirmacion. La carrera entre vincular y eliminar tiene resultados compatibles, sin referencias nuevas a documentos retirados. Eventos de eliminacion comparten identificador de lote y registran usos retirados y conservados. |
| Confirmacion individual y multiple | Verificado | Navegador integrado, API JSON aislada y PDF ficticios. Un permanente muestra usos en 2025 cerrado y 2026 abierto. La confirmacion de dos actuales incluye tambien un PDF sin usos. Se abrio y cancelo ademas la eliminacion de una version anterior, identificada como tal y con su uso abierto. No se confirmo ninguna eliminacion fisica desde el navegador en esta revision. |
| Acciones disponibles para Colegio | Verificado | Biblioteca real en navegador con cuenta Colegio de prueba. Muestra los PDF y descargas, sin formulario de carga ni menus de eliminacion. Al seleccionar ambos actuales aparece Descargar seleccionados y no Eliminar seleccionados. La denegacion directa de API se comprueba por separado en las pruebas HTTP. |
| Cancelacion y teclado | Verificado | Cancelar y Escape conservan los archivos y la seleccion multiple. El foco inicial esta en Cancelar y vuelve al boton de tres puntos o a Eliminar seleccionados. Tab y Shift+Tab recorren listado desplazable y botones dentro del dialogo. Parte de A1 y A2 para esta confirmacion. |
| Error de consulta y recuperacion | Verificado | Se interrumpio solo el servidor local de prueba. La confirmacion mostro un aviso comprensible, Actualizar confirmacion y el boton de eliminar deshabilitado. Al restaurar la conexion y actualizar, se consultaron nuevamente ambos documentos y sus usos y se habilito la confirmacion. Sin borrados durante esta prueba. |
| Redistribucion | Verificado | Dialogo probado a 320 pixeles CSS y biblioteca a 1024. No se encontro desborde horizontal del dialogo ni de los botones. En movil, el desplazamiento permite alcanzar las acciones y el foco del boton se mantiene visible al avanzar con Tab. Alcance parcial de A7. |
| Prisma, codigo y compilacion | Verificado | Generacion del cliente y validacion del esquema aprobadas antes de la pausa. `npm run lint` y `npm run build` aprobados de nuevo tras corregir singular/plural y el mensaje de conexion. |

La migracion y la conservacion de archivos se documentan en [Base de datos](database.md#eliminacion-de-documentos-permanentes) y [Despliegue](deployment.md#publicacion-de-la-eliminacion-de-permanentes). No se modifico el servidor de Hostinger ni se aplicaron sus migraciones.

Siguen pendientes la confirmacion final de un borrado fisico en navegador, sus errores durante el envio y el foco tras desaparecer la fila eliminada; su resultado de servidor si esta comprobado por las pruebas indicadas. El importador JSON conserva el retiro y exige archivos de evidencias importadas, pero no se ejecuto una migracion real de datos de produccion. Tampoco se completo una evaluacion con lector de pantalla, usuarios de la Fundacion ni una verificacion integral WCAG o ASVS. La recuperacion real, No aplica documental y la vista central entre colegios siguen en la lista de avance.

## 17. Seguimiento DOC-01, papelera y restauracion

Implementacion y verificacion del 23 de noviembre de 2026 en la copia local, autorizada por el usuario despues de revisar el flujo propuesto. Se incorpora una papelera por colegio, una ventana inicial de recuperacion de 30 dias y la migracion `20261123_document_recovery`. Las menciones anteriores a borrado fisico inmediato o ausencia de recuperacion corresponden a versiones historicas.

### Comportamiento implementado

- Documentos tiene tres vistas: Por ciclo, Permanentes y Papelera. La papelera muestra nombre, ciclo e indicador cuando corresponden, autor de la eliminacion y fecha limite. Incluye busqueda; Fundacion y Administracion disponen ademas de filtro por origen.
- Las eliminaciones individuales y multiples de PDF propios del ciclo los retiran de las vistas activas y los mantienen recuperables. Reemplazar un PDF conserva tambien el original en papelera. Las confirmaciones explican la recuperacion y mantienen Eliminar como nombre de accion.
- Restaurar un PDF lo agrega de nuevo a su indicador, sin sobrescribir otros archivos. Colegio debe tener acceso al colegio y un formulario editable. Un cierre posterior impide restaurar incluso a Fundacion, con la razon visible junto al boton deshabilitado.
- Los permanentes recuperados vuelven a la biblioteca o a Versiones anteriores segun su cadena, sin promover versiones ni reponer automaticamente vinculos abiertos. Las evidencias historicas conservadas siguen disponibles. Colegio no lista ni restaura permanentes de papelera; la API aplica la misma restriccion.
- El plazo se fija al eliminar. Se configura para nuevos retiros con `FNI_DOCUMENT_TRASH_DAYS`, de 1 a 365 dias. Al vencer, se impide restaurar y la limpieza automatica retira los archivos sin referencias historicas. No se ofrece Vaciar papelera ni borrado definitivo manual en esta etapa.

### Evidencia de verificacion

| Comprobacion | Estado | Evidencia y alcance |
| --- | --- | --- |
| API JSON | Verificado | `npm run test:api`, **36 pruebas aprobadas y 0 fallidas**. Incluye los siete casos compartidos de [document-recovery-cases.mjs](../server/tests/document-recovery-cases.mjs) y la comprobacion de limite exacto en [document-recovery.test.mjs](../server/tests/document-recovery.test.mjs). |
| API Prisma y migraciones | Verificado | Suite `api-prisma-smoke.mjs`, **24 pruebas aprobadas y 0 fallidas**, con los mismos siete casos de recuperacion. Base PostgreSQL temporal independiente, migraciones y semilla aplicadas; servicio detenido al finalizar. Generacion de Prisma y validacion del esquema aprobadas. Total de ambas suites: 60 pruebas. |
| Bytes, nombres y aislamiento | Verificado | En ambos proveedores, el PDF eliminado sigue en disco durante el plazo, no se descarga por rutas activas ni en lote, y recupera sus bytes originales. Sin sesion se rechaza la consulta y otro colegio no consulta ni restaura. Colegio recibe 403 al restaurar un permanente. |
| Concurrencia y contexto | Verificado | Dos restauraciones simultaneas producen una sola alta activa y un solo evento de auditoria. Una confirmacion anterior a otro borrado recibe 409. El estado enviado impide restaurar a Colegio, y un cierre posterior impide restaurar a Fundacion. La biblioteca se recupera sin reponer el uso abierto retirado; la evidencia cerrada conserva sus bytes. |
| Reemplazos, lotes y archivo ausente | Verificado | Se recuperan original reemplazado y dos archivos eliminados en lote, sin sustituirse. Si falta el archivo fisico, restaurar devuelve 409 y mantiene la entrada; al reponer el archivo de prueba se puede restaurar. |
| Vencimiento y limpieza | Verificado | Se adelanta el instante solo en una llamada interna de prueba al proveedor, sin parametro publico de reloj. Un fallo ficticio de limpieza conserva la ventana pendiente para reintento. El procesamiento posterior elimina los archivos sin usos, impide restaurar con 410 y conserva el PDF de una evidencia cerrada. La ejecucion periodica natural de 30 dias no se observo en tiempo real. |
| Recorrido Fundacion | Verificado | Navegador integrado y JSON aislado con PDF ficticios. Papelera con un PDF propio de ciclo abierto, uno retirado antes de cerrar 2025 y un permanente con evidencia historica. Busqueda, filtro de origen y mensaje sin coincidencias comprobados. Restaurar el permanente lo retira de papelera, muestra el resultado y lo hace aparecer de nuevo en biblioteca. |
| Recorrido Colegio y foco | Verificado | Colegio ve solo los dos PDF del ciclo, sin filtro ni acciones para permanentes. Tab desde Buscar alcanza Restaurar del ciclo abierto y omite el boton deshabilitado del ciclo cerrado. Enter restaura el PDF, el foco pasa a Documentos eliminados y se muestra el resultado. Por ciclo vuelve a mostrar el nombre enlazado del archivo recuperado. Parte de A1 y A2. |
| Movil y mensajes | Verificado | Vista probada a 320 pixeles CSS, busqueda y acciones dentro del ancho disponible. Comprobacion adicional a 1024. La ayuda detallada es desplegable y la razon del bloqueo queda junto al archivo. Sin errores de consola en el recorrido. Parte de A7, sin equivalencia con una evaluacion completa de accesibilidad. |
| Calidad y compilacion | Verificado | `npm run lint`, `npm run build`, validacion del esquema y `git diff --check` aprobados. Los ajustes posteriores a las suites del servidor afectaron solo a redaccion y estilos de la interfaz. |

Quedan pendientes la comprobacion manual de errores de restauracion y recuperacion de conexion en navegador, el lector de pantalla y una sesion con usuarios de Colegio y Fundacion. No se realizo una importacion o restauracion de respaldo real ni una publicacion en Hostinger. La ventana de recuperacion es una regla operativa configurable; no sustituye una politica de retencion de datos acordada con la Fundacion. El siguiente punto de la lista es No aplica documental con motivo.

## 18. Seguimiento DOC-01, No aplica documental con motivo

Implementacion y revision del 23 de noviembre de 2026 en la copia local, continuando la lista autorizada por el usuario. Persona y tarea: Colegio o Fundacion necesita explicar que no corresponde presentar un PDF para un indicador concreto, sin confundirlo con una carga pendiente ni modificar respuestas del cuestionario. La marca pertenece al colegio, ciclo e indicador; la revision de Fundacion mantiene su estado propio.

### Comportamiento implementado

- Marcar No aplica en Evidencias abre un dialogo con colegio, ciclo, indicador y motivo obligatorio, de hasta 1000 caracteres. El motivo, autor y fecha aparecen en Evaluacion, Documentos de Colegio y Fundacion, Formulario y Revision.
- No aplica documental dispensa el PDF sin cambiar las respuestas SI/NO/NA ni aprobar el indicador. No se eliminan archivos al marcarlo: si ya hay PDF activos se exige retirarlos antes. Cargas, vinculaciones y restauraciones se rechazan mientras la marca siga activa.
- Editar motivo conserva la condicion; Volver a solicitar PDF retira la marca y el motivo actual, manteniendo el cambio previo en auditoria. Documentos muestra PDF pendiente cuando corresponde y mantiene la fila para poder continuar la tarea. Las filas No aplica se buscan por motivo y se cuentan separadas de los PDF.
- El estado se guarda aparte de respuestas y archivos. Una escritura general de respuestas antigua o manipulada no lo cambia. Si otra persona modifico el estado, se rechaza el guardado anterior y se ofrece Actualizar estado antes de editar nuevamente.
- Se respetan colegio, formulario enviado y ciclos cerrados. En estos ultimos la marca y el motivo se consultan sin botones de edicion. No se propaga la marca a otros ciclos ni a la biblioteca permanente.

### Evidencia de verificacion

| Comprobacion | Estado | Evidencia y alcance |
| --- | --- | --- |
| API JSON | Verificado | `npm run test:api`: **43 pruebas aprobadas y 0 fallidas**. Incluye seis casos compartidos en [document-requirement-cases.mjs](../server/tests/document-requirement-cases.mjs) y limites de motivo y version en [document-requirements.test.mjs](../server/tests/document-requirements.test.mjs). |
| API Prisma y migracion | Verificado | Suite `api-prisma-smoke.mjs`: **30 pruebas aprobadas y 0 fallidas**, con los mismos seis casos. PostgreSQL temporal independiente, migraciones y semilla aplicadas; servicio detenido al terminar. Esquema validado y cliente generado. Total: 73 pruebas entre las dos suites. |
| Permisos, motivo y estado independiente | Verificado | Sin sesion recibe 401; otro colegio 403; motivo vacio, demasiado largo o cuerpo incorrecto reciben 400; indicador inexistente recibe 404. Se comprueban motivo normalizado, autor, preguntas y revision sin cambios, reduccion del faltante documental y guardado general que no puede sobrescribir la marca. |
| Concurrencia, PDF y papelera | Verificado | Ediciones simultaneas del motivo producen un guardado y un 409. Marcar No aplica y cargar un PDF simultaneamente no deja ambos estados activos. Se rechazan carga, vinculo y restauracion mientras la marca esta vigente, y Papelera explica el bloqueo. Tras solicitar PDF otra vez, se puede restaurar el archivo. |
| Envio y cierre | Verificado | Colegio no cambia el estado con formulario enviado; Fundacion conserva su permiso documental en ciclo abierto. Tras cerrar, tampoco Fundacion puede cambiarlo. El motivo se mantiene y otro ciclo comienza sin la marca. |
| Recorrido de Colegio | Verificado | Navegador integrado y JSON aislado. Se marca Resolucion de especialidad T.P. sin PDF, con motivo de modalidad educativa. La pregunta NA y Formulario pendiente se mantienen. En Documentos la fila pasa de No aplica a PDF pendiente al solicitar PDF, y vuelve a No aplica al guardar un nuevo motivo. Con cinco PDF en REX, Marcar No aplica permanece deshabilitado. |
| Recorrido de Fundacion | Verificado | Documentos, Formulario y Revision muestran el mismo motivo y autor guardados por Colegio. Buscar humanista en Documentos encuentra la fila por su motivo. Revision muestra la pregunta NA y revision Pendiente junto al bloque documental No aplica, sin aprobacion automatica. |
| Conflicto de motivo en navegador | Verificado | Con el dialogo abierto, otra sesion ficticia modifica el motivo. Guardar el texto anterior muestra el aviso de cambio sin sobrescribirlo. Actualizar estado recupera el motivo de Fundacion; una nueva edicion desde ese estado guarda correctamente. |
| Dialogo, teclado y movil | Verificado | Motivo vacio mantiene Guardar deshabilitado. Foco inicial en textarea, Tab recorre Cancelar y Guardar y vuelve al campo; Escape cancela y devuelve el foco al boton de origen. Dialogo de 320 pixeles CSS sin desborde horizontal. Comprobacion adicional a 1024. Alcance parcial de A1, A2 y A7. |
| Consulta historica en interfaz | Verificado | Colegio en Documentos y Fundacion en Revision consultan el No aplica de 2025 cerrado sin Editar motivo ni Volver a solicitar PDF. Los botones se conservan en 2026 abierto. |
| Guardado local simultaneo | Verificado | Se detecto EPERM al reemplazar atomicamente el JSON en Windows mientras habia lecturas activas. Se incorporo un reintento acotado para bloqueos transitorios, conservando la cola y el reemplazo atomico. Las pruebas simultaneas que detectaron el fallo pasan con la correccion. No modifica el proveedor Prisma. |
| Calidad del cambio | Verificado | Lint, compilacion, generacion del cliente, validacion del esquema y `git diff --check` aprobados. Los respaldos incorporan la tabla y el importador valida la marca y sus conflictos; se revisaron esas rutas, sin importar un respaldo real de produccion. |

Quedan pendientes la recuperacion ante un corte de conexion en este dialogo, lector de pantalla y tareas con usuarios. La evaluacion completa de accesibilidad y ASVS sigue abierta. La migracion `20261123_document_not_applicable` y su publicacion en Hostinger estan pendientes. El siguiente punto es ampliar la vinculacion de permanentes a otros indicadores del mismo colegio.

## 19. Ajuste visual, acciones de revision

Correccion del 23 de noviembre de 2026 a partir de la captura del usuario: Aprobar, Observar y Bloquear se comprimian en tres columnas aunque el panel de revision fuera estrecho. El cambio afecta solo a su presentacion en Revision de Fundacion.

- Los botones se distribuyen segun el ancho de su panel. Con menos de 22 rem disponibles se apilan; con espacio suficiente se muestran en una fila. Cada boton tiene una altura minima de 44 pixeles CSS y conserva su etiqueta completa.
- Verificado en navegador integrado con datos ficticios a 320, 768, 1024 y 1600 pixeles CSS. A 320 y 1024 aparecen en una columna; a 768 y 1600 caben los tres en una fila por el ancho real del panel. No se encontro desborde de texto ni del grupo.
- Verificado Tab de Aprobar a Observar y Bloquear, sin activar ninguna accion. Los tres permanecen deshabilitados en el ciclo 2025 cerrado y habilitados en 2026 abierto.
- `npm run lint`, `npm run build` y `git diff --check` aprobados. No se repitieron las suites HTTP de la seccion 18 por tratarse de un ajuste de estilos, distribucion y nombre accesible del grupo.

Sigue pendiente la publicacion en Hostinger y la revision completa de accesibilidad. Este ajuste no cambia el siguiente punto funcional de la lista de Documentos.

## 20. Ajuste visual, espacio de los recuadros de revision

Correccion del 23 de noviembre de 2026 tras la segunda captura del usuario. Respuestas del colegio y Referencia y comentario quedaban demasiado estrechos al compartir tres columnas con Revision. Complementa el ajuste de botones de la seccion 19; sus medidas por viewport describen aquella distribucion anterior.

- Se agrupan Respuestas y Referencia una debajo de la otra en una columna amplia, junto al panel de Revision. Si el indicador tiene menos de 36 rem de ancho, todos los bloques se apilan. Evidencias ocupa el ancho completo debajo de ambos.
- Los tres titulos se identifican como encabezados. El texto del colegio conserva sus saltos de linea y admite referencias largas sin forzar el ancho de la pagina. La distribucion de botones sigue dependiendo del ancho del panel de Revision.
- Verificado en navegador integrado, datos ficticios y anchos de 320, 768, 1024, 1280 y 1600 pixeles CSS. A 320 todos los bloques se apilan; desde 768 se observan las dos zonas. A 1024 las tarjetas de informacion y Revision miden aproximadamente 300 pixeles de ancho y el comentario de prueba se lee en una linea. No se encontro desborde horizontal de tarjetas ni de pagina.
- Con esta nueva distribucion, los botones se apilan a 320, 768 y 1024, y caben en una fila a 1280 y 1600. Tab conserva el recorrido Aprobar, Observar, Bloquear. No se activo ninguna accion de revision durante la comprobacion y no se observaron errores de consola.
- Lint, compilacion y `git diff --check` aprobados. El alcance es maquetacion y encabezados, sin cambios funcionales o de persistencia; no se repitieron las suites HTTP.

Pendientes la publicacion en Hostinger y la evaluacion completa de accesibilidad y con usuarios. El siguiente punto funcional permanece en la lista de avance.

## 21. Permanentes compartidos entre indicadores

Implementacion y verificacion del 23 de noviembre de 2026 en la copia local. Se amplia la vinculacion que antes se limitaba a seis relaciones entre categoria e indicador. Las categorias de biblioteca se conservan para organizar; cualquier permanente vigente del colegio puede elegirse en un indicador que admita documentos. No se agrega migracion en esta etapa.

### Comportamiento implementado

- Evaluacion de Colegio, Formulario y Revision de Fundacion comparten el selector Permanentes del colegio. Permite buscar por nombre o categoria sin exigir tildes, filtrar categoria, consultar el PDF y su fecha antes de vincular, actualizar la lista y cerrar con boton o Escape.
- La lista solo ofrece versiones vigentes del colegio y excluye las ya vinculadas a ese indicador. Un mismo archivo puede usarse en otros indicadores y areas, junto con PDF propios del ciclo y otros permanentes. Al vincular se confirma el resultado, se limpian los filtros y el foco vuelve al selector de los documentos restantes.
- La API revalida colegio, indicador, version vigente, biblioteca activa, ciclo y permiso de edicion. Mantiene el bloqueo por No aplica, envio de Colegio y ciclo cerrado. Crear una version nueva no sustituye las referencias anteriores; desvincular un indicador no elimina el archivo ni sus otros usos.
- La categoria elegida sigue visible aunque deje de tener candidatos, para evitar mostrar Todas las categorias mientras se aplica otro filtro. Los estados sin biblioteca, sin candidatos o sin coincidencias tienen mensajes distintos. Un fallo de conexion permite reintentar con Actualizar lista.

### Evidencia de verificacion

| Comprobacion | Estado | Evidencia y alcance |
| --- | --- | --- |
| API JSON | Verificado | `npm run test:api`: **49 pruebas aprobadas, 0 fallidas**. Los seis casos nuevos compartidos estan en [permanent-link-cases.mjs](../server/tests/permanent-link-cases.mjs). |
| API Prisma | Verificado | **36 pruebas aprobadas, 0 fallidas**, incluidos los mismos seis casos. PostgreSQL temporal independiente con migraciones y semilla; servicio detenido al finalizar. Total acumulado de ambas suites: **85**. |
| Reutilizacion y almacenamiento | Verificado | Convenios PIE y SEP, categorias antes sin indicador fijo, vinculados a dos indicadores de areas distintas y otro ciclo. Se mezclan dos permanentes con un PDF del ciclo. Los nombres y bytes se conservan; el listado fisico del directorio de PDF no cambia por vincular. |
| Permisos y requisitos | Verificado | Sin sesion 401; otro colegio 403; PDF de otro colegio, indicador inexistente y documento inexistente 404; falta de seleccion 400. No aplica, envio escolar y cierre impiden editar con 409. Fundacion puede vincular tras el envio escolar y no tras el cierre. |
| Versiones y operaciones simultaneas | Verificado | La version nueva no cambia las referencias de ciclos abiertos ni cerrados. La anterior no adquiere nuevos usos. Dos llamadas simultaneas crean una sola evidencia y un evento de auditoria. Eliminar biblioteca frente a vincular produce una sola alternativa valida, sin referencias a un archivo retirado. |
| Otros usos y eliminacion | Verificado | Desvincular uno conserva el PDF y los otros usos. Eliminar SEP de biblioteca retira dos usos abiertos en indicadores distintos y conserva uno cerrado, sin alterar PIE ni el PDF del ciclo. |
| Recorrido en navegador | Verificado | JSON aislado, datos ficticios. Colegio vincula PIE y SEP en un indicador antes sin selector. Fundacion vincula los mismos archivos en un indicador de otra area desde Formulario y Revision. Biblioteca excluye el documento de otro colegio, la version anterior y los ya usados. El PDF abre en su visor antes de vincular. |
| Busqueda, teclado y adaptacion | Verificado parcial | Busqueda constitucion encuentra constitucion con tilde; filtro de categoria, ausencia de coincidencias y restablecimiento comprobados. Al abrir se enfoca Buscar documento, Escape devuelve el foco al boton y un vinculo exitoso lo devuelve al selector. Se revisaron anchos de 320 y 1024 sin desborde de pagina ni panel, ademas de una captura de escritorio. No equivale a una evaluacion completa de accesibilidad. |
| Consulta y errores | Verificado | No aplica oculta la vinculacion; ciclos cerrados permiten descargar y no vincular, tanto en Colegio como en Revision de Fundacion. Se interrumpio la API local: mensaje de conexion comprensible y recuperacion con Actualizar lista tras reiniciar el servicio. Sin errores de consola en la vista final de Revision. |
| Comprobaciones de entrega | Verificado | `npm run lint`, `npm run build` y revision de espacios aprobados. Captura `fni-permanentes-varios-indicadores.jpg`. No publicado en Hostinger. |

Pendientes la vista central de Documentos, la evaluacion completa de accesibilidad y con usuarios y la publicacion. Los otros dialogos conservan sus pendientes de fallos de conexion. Esta etapa no modifica ni vuelve a certificar los recorridos historicos documentados arriba.

## 22. Alineacion de accesos y entrada Documentos en el menu

Ajustes locales del 23 de noviembre de 2026 durante el recorrido del usuario. En las tarjetas del panel, Documentos y Revision usaban estilos distintos. Ambos usan ahora los botones compartidos, texto centrado y altura minima de 44 pixeles CSS.

- Documentos se incorpora al menu FNI para Fundacion y los perfiles administrativos, incluida Plataforma. La entrada `/foundation/documents` requiere los mismos perfiles que los documentos del colegio. Colegio conserva su acceso directo a sus propios documentos.
- La nueva entrada permite elegir colegio y ciclo y abrir la pantalla existente. Muestra los ciclos cerrados como Solo consulta, impide continuar sin colegio y ciclo y ofrece reintento si falla la carga. No agrega una API ni modifica permisos o datos de documentos.
- El menu mantiene Documentos marcado y con `aria-current=page` tanto en la entrada como dentro de los documentos de un colegio, incluidos Permanentes y Papelera. Ese enlace permite volver a elegir colegio; el menu movil se cierra al navegar.
- Se comprobaron en navegador los recorridos de Fundacion y Plataforma hasta los documentos de CACE en 2026, y desde Plataforma las vistas Permanentes y Papelera. Las dos acciones del panel miden 44 pixeles de alto y el centro de sus textos coincide con el centro del boton. Se comprobo la entrada en un viewport movil de 357 pixeles sin desborde y en escritorio.
- Lint, compilacion y revision de espacios aprobados. La verificacion HTTP de 85 pruebas de QA 21 sigue como ultimo registro funcional; no se repitio para estos cambios de interfaz y navegacion. Captura `fni-menu-documentos.jpg`.

Esta entrada no completa la vista central de todos los archivos y sus filtros conjuntos. Se mantiene ese punto pendiente en la lista de avance. Cambios locales, sin publicacion en Hostinger.

## 23. Recuperacion de vistas tras una actualizacion local

Correccion del 23 de noviembre de 2026 a partir del error al entrar a Revision. Una pestana abierta conservaba la referencia a un recurso JavaScript de una compilacion anterior; la reconstruccion de `dist` lo habia eliminado. La peticion de ese recurso fallaba y el router mostraba su pantalla tecnica por defecto.

- La compilacion conserva los recursos de versiones anteriores presentes en su misma carpeta de salida (`emptyOutDir: false`). Las pestanas abiertas pueden seguir solicitandolos durante los recorridos locales.
- Las rutas principales y el acceso incorporan una pantalla de error disponible desde el inicio, independiente de las vistas diferidas. Un fallo de carga muestra un mensaje comprensible, Volver a cargar e Ir al inicio. La recarga requiere una accion de la persona y conserva la URL de la vista que se intentaba abrir. No se muestran el error original ni su traza en la interfaz.
- Se preparo una copia aislada en `127.0.0.1:4320`, con datos de prueba independientes y una copia de los archivos compilados. Se retiro temporalmente solo en esa copia el recurso de SchoolReviewPage. Entrar desde el enlace Revision del panel reprodujo el fallo de importacion y mostro el aviso previsto. Ir al inicio permitio volver al panel. Tras restaurar el recurso, Volver a cargar abrio Revision de CACE en 2026 en la misma URL.
- En la vista principal `localhost:4317`, se comprobaron HTTP 200 para el recurso anterior `SchoolReviewPage-DYHxpczv.js`, el actual `SchoolReviewPage-CkbpEo6I.js` y la ruta de Revision. El HTML mantiene `Cache-Control: no-store` y los recursos versionados su cache inmutable.
- Se verifico con el perfil de Plataforma la apertura real desde Panel del ciclo al enlace Revision y se dejo esa vista disponible para el usuario. Capturas `fni-aviso-actualizar-vista.jpg` y `fni-revision-recuperada.jpg`. La API de la copia aislada se detuvo al terminar.
- Compilacion, lint y revision de espacios aprobados. No se modificaron las API, los permisos ni los registros documentales y no se repitieron las suites HTTP de documentos de QA 21.

La conservacion cubre reconstrucciones que reutilizan la misma carpeta `dist`. Una imagen o instalacion nueva no hereda esos recursos; la pantalla de recuperacion permite recargar en ese caso. No se publica ningun cambio en Hostinger en esta etapa.

## 24. Documentos por archivo, con eliminacion visible

Implementacion local del 23 de noviembre de 2026 a partir del recorrido del usuario. La tabla anterior daba prioridad a los indicadores y agrupaba sus PDF en una celda. Por ciclo usa ahora la misma vista compartida para Colegio y Fundacion, con una fila por adjunto y su indicador como contexto. Un permanente usado en distintos indicadores conserva una fila por vinculo, identificada por el indicador; no se duplican los bytes del PDF.

- Nombre del PDF destacado y enlazado al visor; origen, tamano y fecha como datos secundarios. Descargar y Eliminar se muestran directamente en cada fila. Se mantienen las confirmaciones existentes: los archivos propios pasan a papelera y los permanentes se retiran solo del indicador. La biblioteca se administra desde Permanentes.
- Se retiran las columnas de revision y referencias del listado de archivos y los botones generales Ver formulario e Ir a revision. El nombre del indicador lleva a Revision para Fundacion/Plataforma o a Evaluacion para Colegio, con area, indicador, colegio y ciclo correctos.
- Busqueda por archivo y contexto, sin exigir tildes; filtros por area y origen y selector de ciclo. La coincidencia en un nombre muestra ese PDF, sin incluir sus adjuntos hermanos. La seleccion se limita a los resultados visibles y se reinicia al cambiar ese conjunto. Una confirmacion multiple identifica tambien el indicador de cada archivo.
- Los registros sin PDF se conservan en una seccion desplegable que incluye No aplica y sus motivos. La busqueda o un filtro directo por indicador la abren. Sus controles conservan los permisos de edicion. Los ciclos cerrados y formularios enviados a revision muestran su razon de consulta y deshabilitan Eliminar.

### Verificaciones realizadas

| Comprobacion | Resultado y alcance |
| --- | --- |
| Lista, busqueda y filtros | Navegador integrado, JSON aislado en `127.0.0.1:4321`, con 8 adjuntos: 5 permanentes y 3 propios. Buscar Antecedente muestra solo 1 PDF; los filtros de origen muestran 3 del ciclo o 5 permanentes. Buscar un motivo encuentra el registro No aplica. |
| Eliminacion individual | Cancelar conserva los 8 adjuntos. Eliminar Anexo 1 del ciclo deja 7 y conserva el archivo recuperable. Retirar PIE de un indicador deja 6, con el permanente aun visible en biblioteca y en otros dos indicadores. |
| Eliminacion multiple | Seleccionar dos archivos propios de indicadores distintos muestra ambos nombres y sus indicadores en la confirmacion. La operacion deja 4 adjuntos y limpia la seleccion. Verificacion independiente de API: los 4 vinculos restantes son permanentes, PIE conserva 2 usos, la biblioteca conserva su archivo y hay 3 PDF propios recuperables en papelera. |
| Permisos de Colegio | Una URL con otro schoolId mantiene el colegio propio. Tras enviar el formulario, los 4 botones Eliminar quedan deshabilitados. En el ciclo 2093 cerrado, el unico PDF se puede consultar y su eliminacion esta deshabilitada. |
| Enlaces de contexto | Colegio abre Proyecto educativo institucional en Temas academicos mediante el enlace del archivo, con area e indicador correctos en la URL y la pantalla. |
| Cierre concurrente | Fundacion abre una confirmacion en 2026 enviado y editable. Al cerrar el ciclo desde otra sesion de prueba, confirmar recibe el mensaje de ciclo cerrado, mantiene el dialogo y no retira el archivo. Tras cancelar y recargar siguen los 4 adjuntos. |
| Adaptacion | A 320 pixeles se corrigio el ancho del selector de ciclo; pagina de 305 pixeles de contenido, sin desborde y filas apiladas legibles. Se revisaron las acciones y nombres completos. En escritorio de 1280 pixeles la pagina mide 1265, sin desborde. |
| Vista local del usuario | Plataforma muestra los 6 adjuntos originales de CACE en 2026, sin los botones generales del formulario/revision y con las acciones visibles. Los borrados se probaron solo en la copia aislada. Captura `fni-documentos-por-archivo.jpg`; vista local dejada disponible. |
| Entrega | Lint, compilacion y revision de espacios aprobados. Sin cambios en API ni migraciones; se verificaron los recorridos reales del navegador y no se repitieron las 85 pruebas HTTP de QA 21. API de prueba detenida al terminar. |

La biblioteca de Permanentes y la Papelera conservan sus vistas. Sigue pendiente el listado conjunto entre varios colegios, la revision completa de accesibilidad y con usuarios y la publicacion en Hostinger.

## 25. Subir PDF desde Documentos y cambiar de colegio

Implementacion local del 23 de noviembre de 2026 a partir de la solicitud del usuario. Por ciclo incorpora Subir documento. La ventana identifica colegio y ciclo, permite elegir area e indicador y agregar un PDF con su nombre original. Se reutiliza la carga existente, agregando evidencia sin reemplazar los archivos anteriores.

- La ventana admite un PDF por operacion, de hasta 10 MB. Los indicadores No aplica se identifican y quedan deshabilitados. Cancelar y Escape cierran sin cambios y devuelven el foco al boton. El estado de carga bloquea el cierre y los envios repetidos; el identificador de intento se conserva para reintentar el mismo archivo en el mismo indicador. No hay reintentos automaticos.
- Al completar, se actualiza la lista, se confirma el resultado con un enlace al PDF y se limpian los filtros que podrian ocultarlo. Si se carga para otro indicador, se retira el filtro directo anterior. Colegio conserva la restriccion por envio y todos los perfiles respetan los ciclos cerrados.
- El selector Colegio permanece junto a Por ciclo, Permanentes y Papelera para Fundacion y administradores. Consulta el directorio autorizado y conserva ciclo y pestana al cambiar. Retira el filtro de indicador y la etiqueta del colegio anterior; la seleccion de documentos se reinicia. Ante un fallo del directorio ofrece Reintentar y Elegir colegio. El perfil Colegio no recibe este selector.
- La carga muestra el contexto actual como lectura y queda vinculada a ese contexto durante la solicitud. La biblioteca de permanentes mantiene su carga por categorias en la pestana correspondiente.

### Evidencia de verificacion

| Comprobacion | Resultado y alcance |
| --- | --- |
| Cambio entre colegios | JSON independiente en `127.0.0.1:4322`. Fundacion pasa de CACE a CCOC manteniendo 2026; una seleccion anterior deja de aparecer. Cambiar desde Permanentes conserva `vista=permanentes` y muestra el archivo de CCOC. Cambiar desde Papelera conserva `vista=papelera`. Volver a Por ciclo permite cargar en el nuevo colegio. |
| Carga real de Fundacion | Dos PDF nuevos al indicador infraestructura-003 de CACE: el total pasa de 8 a 10 y el indicador conserva sus 3 archivos anteriores, quedando con 5. Una carga iniciada con filtro de permanentes limpia ese filtro y muestra el archivo del ciclo. |
| Colegio e indicador correctos | Se carga otro PDF en CCOC/infraestructura-001. Colegio carga otro en CACE/temas-acad-micos-001, conservando los dos permanentes previos. Una URL de Colegio con schoolId ajeno mantiene el contexto propio y no muestra el selector de colegios. |
| Bytes, nombres y aislamiento | Verificacion independiente por API: CACE tiene 11 adjuntos y CCOC 1. Cada uno de los cuatro archivos nuevos aparece una vez en el indicador esperado y descarga exactamente los bytes del archivo ficticio seleccionado. Los nombres originales, archivos previos y No aplica se conservan. |
| Formato, tamano y requisitos | Archivo TXT: mensaje Elige un archivo PDF y envio deshabilitado. PDF de 10.000.001 bytes: mensaje de limite de 10 MB. La opcion infraestructura-004 aparece deshabilitada por No aplica. Sin archivo o indicador no se habilita el envio. |
| Envio y cierre | Tras enviar el formulario, Subir documento queda deshabilitado para Colegio. En 2093 cerrado tampoco se habilita para Fundacion. Si se cierra 2026 desde otra sesion con la ventana ya preparada, subir recibe el error de ciclo cerrado, conserva archivo y seleccion para revisar y no agrega registros; siguen los 11 adjuntos. |
| Teclado y movil | La ventana enfoca Area al abrir y Escape devuelve el foco a Subir documento. A 320 pixeles el contenido de pagina mide 305 y el dialogo 273, sin desborde horizontal. El contexto y los campos se mantienen legibles y los botones accesibles por teclado. |
| Comprobaciones de entrega | Lint, compilacion y revision de espacios aprobados. Las cargas se probaron solo en la copia aislada. En localhost:4317, Plataforma muestra los 13 colegios, el boton de carga habilitado y los 6 adjuntos originales de CACE; se dejo la vista disponible. Capturas `fni-documentos-subir-cambiar-colegio.jpg` y `fni-subir-documento-ventana.jpg`. Sin cambios de API ni migraciones. Se reutilizan las validaciones probadas de ambos proveedores; no se repitieron las suites HTTP de QA 21. API de prueba detenida al terminar. |

La automatizacion del primer selector de archivos se interrumpio. Se retomo la prueba con el flujo documentado del selector y se completaron las cargas reales y las validaciones indicadas. No se afirma una prueba de perdida de respuesta posterior a una carga completada. Sigue pendiente la vista conjunta de archivos de varios colegios y la publicacion en Hostinger.

## 26. Diseno compartido de Por ciclo y Permanentes

Ajuste local del 23 de noviembre de 2026 a partir de las diferencias visuales detectadas por el usuario. Ambas pestanas reutilizan la misma cabecera y fila de archivo: nombre destacado y enlazado al PDF, datos secundarios, contexto de indicador o categoria y Descargar/Eliminar visibles. Permanentes deja de mostrar el formulario de carga fijo y las tarjetas de categorias vacias.

- Subir documento abre una ventana con el colegio actual, categoria y PDF. Hereda el filtro de categoria cuando esta seleccionado. Subir nueva version abre la misma ventana para el archivo elegido, mantiene su categoria y explica que sus usos anteriores se conservan. Ambas cargas mantienen el nombre original, el limite de 10 MB y el identificador para reintentar el mismo envio.
- Busqueda por nombre o categoria sin exigir tildes, filtro de categoria y selector de versiones Actuales, Todas o Anteriores. La seleccion multiple se limita a los archivos visibles y se reinicia cuando cambia ese conjunto. Las versiones anteriores siguen disponibles para consulta, descarga y eliminacion con la confirmacion existente.
- Se conservan los permisos: Colegio consulta y descarga la biblioteca; Fundacion y perfiles administrativos pueden cargar, versionar y eliminar. Eliminar de biblioteca conserva la comprobacion de usos, retiro de vinculos abiertos, evidencias cerradas y recuperacion desde Papelera. No hay cambios de API ni migraciones.

### Evidencia de verificacion

| Comprobacion | Resultado y alcance |
| --- | --- |
| Lista y filtros | Copia JSON aislada en `127.0.0.1:4323`, con 4 PDF actuales y 1 anterior. Buscar resolucion devuelve solo el PDF actual coincidente; Convenio PIE devuelve su archivo; Anteriores muestra solo la resolucion anterior; Todas muestra los 5. Filtrar despues de seleccionar todos retira las acciones de seleccion. |
| Carga real | Se sube Documento de prueba (nombre original).pdf desde la categoria PIE filtrada. Se conserva su nombre, se muestra la confirmacion y se limpian los filtros, con 5 PDF actuales. TXT y PDF de 10.000.001 bytes muestran mensajes especificos y mantienen el envio deshabilitado. |
| Nueva version y usos | Se carga Otro PDF para el mismo indicador.pdf como nueva version de Convenio PIE 2026.pdf. La biblioteca mantiene 5 actuales y agrega una version anterior. Por ciclo sigue mostrando el PIE anterior en 2026, sin sustituir las evidencias existentes. |
| Eliminacion individual y multiple | Se elimina la resolucion anterior desde su boton visible. Despues se seleccionan el PIE anterior y el PDF nuevo independiente: la confirmacion identifica los dos archivos, un uso abierto a retirar y un uso cerrado a conservar. Cancelar conserva los 6 archivos restantes. Confirmar deja 4 actuales y limpia la seleccion. |
| Verificacion independiente de datos | API: la nueva version descarga exactamente los bytes del PDF ficticio; 2026 conserva su PDF propio; 2093 cerrado conserva el PIE anterior y permite descargarlo; los 3 permanentes retirados aparecen recuperables en Papelera. Los 6 adjuntos originales de la vista principal en localhost:4317 permanecen intactos. |
| Permisos y contexto | Colegio no muestra carga, nuevas versiones ni selector de colegios y tiene Eliminar deshabilitado. En el ciclo cerrado, Fundacion conserva consulta y descarga con carga/eliminacion del vinculo deshabilitadas. Cambiar de CACE a CCOC en Permanentes muestra solo el archivo de CCOC y limpia la seleccion. |
| Teclado y movil | Abrir la carga enfoca Categoria; Escape devuelve el foco a Subir documento. A 320 pixeles, pagina de 305 pixeles de contenido y dialogo de 273, sin desborde horizontal. Vista de escritorio revisada. |
| Entrega | Compilacion, lint y revision de espacios aprobados. La API de prueba se detuvo al terminar. Se dejo Permanentes disponible en localhost:4317 con el perfil de Plataforma y los archivos originales; captura `fni-permanentes-diseno-unificado.jpg`. |

La sesion local de navegador se reinicio durante una recarga de la copia de prueba. Se cerraron las pestanas de vistas anteriores y se completaron los recorridos mediante la navegacion normal; no se modifica autenticacion ni se afirma corregido ese comportamiento. No se repiten las 85 pruebas HTTP de QA 21 para este cambio de interfaz. Permanecen pendientes la vista conjunta entre colegios, accesibilidad completa con usuarios y publicacion en Hostinger.

## 27. Vista central de Documentos entre colegios y ciclos

Implementacion local del 23 de noviembre de 2026. La entrada Documentos de Fundacion y perfiles administrativos abre una lista conjunta de archivos. Colegio mantiene su vista propia y no puede acceder al listado institucional, ni desde la ruta ni desde la API.

- Busqueda sin exigir tildes por archivo, colegio, indicador, area, categoria y nombre del ciclo; filtros de colegio, ciclo de uso, tipo, categoria permanente y versiones. Los filtros adicionales se agrupan en un desplegable. Filtrar por ciclo devuelve documentos efectivamente usados en ese ciclo; un permanente sin usos aparece al consultar Todos los ciclos.
- Cada PDF permanente aparece una sola vez y permite desplegar todos sus usos, incluso cuando el filtro coincide con uno solo. Se distinguen actuales, anteriores y retirados de biblioteca conservados en ciclos cerrados. Estos ultimos descargan mediante su evidencia historica autorizada y son de solo consulta. No se duplican los bytes del archivo.
- Paginacion de 25 archivos, conteos de resultados y seleccion limitada a la pagina visible. Cambiar pagina, filtros o actualizar limpia la seleccion. Al pasar de pagina, el foco y la vista vuelven al encabezado Archivos. La seleccion con algun PDF de solo consulta conserva la descarga y deshabilita eliminar con una explicacion.
- Subir documento pide primero colegio, tipo y, para archivos del ciclo, un ciclo abierto. Despues abre la ventana compartida de carga por indicador o categoria. Revisa el contexto antes de continuar, mantiene No aplica y las restricciones de ciclo en servidor, conserva los PDF anteriores y limpia filtros al terminar. Cancelar devuelve el foco al boton original.
- Descargar uno produce un PDF con su nombre original; varios, un paquete con los nombres preservados y las colisiones resueltas. Se admiten selecciones mixtas entre colegios y tipos, manteniendo los limites de 50 archivos y 100 MB.
- Eliminar uno o varios usa una confirmacion con nombres, colegios, ciclos e indicadores y los usos abiertos a retirar o cerrados a conservar. El servidor vuelve a validar la seleccion y la huella de esos usos dentro de una sola operacion JSON o transaccion PostgreSQL. Si cambio un documento, una version, un uso o el cierre de un ciclo, no se aplica una eliminacion parcial. Los archivos propios y de biblioteca pasan a sus papeleras; no hay purga desde la interfaz.
- Se agrega Todos los documentos en la vista de un colegio para volver al listado central. Los enlaces de uso abren Revision con colegio, ciclo, area e indicador. Los permanentes historicos retirados llevan al ciclo de consulta, no a una biblioteca donde ya no estan disponibles.

### Evidencia de verificacion

| Comprobacion | Resultado y alcance |
| --- | --- |
| API JSON y PostgreSQL | 57 pruebas JSON y 43 Prisma aprobadas, **100 en total**. Los casos nuevos cubren permisos de sesion/perfil, filtros invalidos, paginacion estable, versiones, un permanente con multiples usos, descarga mixta con nombres repetidos, seleccion caducada, cierre posterior, nuevas versiones, eliminacion conjunta entre colegios, recuperacion, auditoria y vinculacion concurrente con eliminacion. PostgreSQL temporal detenido al terminar. |
| Navegador y filtros | JSON independiente en 127.0.0.1:4324: 32 PDF iniciales de 2 colegios. Primera pagina con 25; segunda con 7 y seleccion limpia. Filtro CACE muestra 7 archivos; resolucion sin tilde muestra sus 2 versiones; categoria y Anteriores muestran solo el PDF esperado. La busqueda literal all se conserva y muestra el estado vacio. |
| Cargas reales | Un permanente a CCOC/Convenio PIE y un PDF propio a CACE/2026/infraestructura-003. Se conservan nombres y archivos previos. Verificacion independiente por API del colegio, tipo, categoria e indicador resultantes. La opcion No aplica sigue deshabilitada en la carga compartida. |
| Descargas reales | Desde seleccion: un Antecedente del ciclo 2026.pdf y un paquete con ese archivo de CCOC y el PIE de CACE. Se comprobaron formato, nombres y bytes en las descargas reales, ademas de las pruebas HTTP. |
| Eliminacion y consulta historica | Confirmacion de dos archivos de tipos y colegios distintos muestra los dos usos abiertos del PIE y uno cerrado a conservar. Cancelar mantiene los 4 resultados filtrados. Confirmar elimina el PDF propio de CCOC y retira el PIE de biblioteca/2026, dejando el uso de 2093 consultable y Eliminar deshabilitado. API independiente comprueba dos archivos recuperables y el uso cerrado restante. Catalogo final de prueba: 33 archivos tras las dos cargas y esa eliminacion. |
| Error y reintento | Se detuvo temporalmente solo la API de prueba. Actualizar lista muestra el mensaje de conexion y Reintentar. Al reanudar la misma API, el reintento recupera los datos sin recargar la pagina. No se afirma una prueba de respuesta perdida despues de confirmar una eliminacion. |
| Perfiles y navegacion | Fundacion recorre central, evidencia historica del colegio y regreso por Todos los documentos. Colegio conserva /school/documents y no tiene ese acceso global; una URL institucional lo devuelve a su panel. Plataforma se comprueba en la vista principal al entregar. |
| Movil y teclado | A 320 pixeles, pagina de 305 de contenido y dialogo de 273, sin desborde horizontal. Categoria, colegio e indicadores conservan sus etiquetas. Escape en el segundo paso vuelve al boton Subir documento. Cambiar de pagina enfoca Archivos y lo posiciona a 128 pixeles del borde superior. |
| Entrega local | Compilacion, lint y revision de espacios aprobados. API de prueba detenida. Se actualizo el servicio localhost:4317 conservando su carpeta y los 6 adjuntos originales de CACE/2026. Plataforma muestra la lista conjunta de 7 PDF de 2 colegios; se dejo disponible con captura `fni-documentos-vista-central.jpg`. Sin publicacion en Hostinger. |

Durante el recorrido se reprodujo un fallo de sesiones JSON ya observado en QA anteriores: una lectura podia coincidir con la escritura directa del archivo y tratar una sesion valida como inexistente. La reproduccion con 400 solicitudes encadenadas produjo 10 respuestas 401; se cambio el guardado de sesiones a archivo temporal y reemplazo atomico, conservando cola de escrituras y reintentos acotados de Windows. La misma reproduccion despues de la correccion dio 300 respuestas 200 y 100 respuestas 204, sin 401. Se agrego una regresion de 240 solicitudes concurrentes y se comprobo nuevamente el regreso desde un colegio al listado. No se cambian credenciales, vigencia, cookies ni permisos; Prisma no utiliza este archivo local.

La primera automatizacion del selector de archivos se interrumpio sin seleccionar ni enviar el archivo. Se comprobo el estado y se completo la carga con el selector documentado y clic nativo del navegador, sin duplicarla. Las pruebas de mutacion se realizaron solo en la copia aislada. La consulta central pagina los resultados en servidor, pero actualmente carga metadatos para filtrarlos; no se afirma una prueba de volumen masivo. Sin migraciones nuevas en esta etapa; persisten las migraciones acumuladas y la publicacion en Hostinger pendientes, junto con accesibilidad completa y recorridos con usuarios.

## 28. Primera revision de accesibilidad y preparacion de pruebas de uso

Revision local del punto 13, realizada el 23 de noviembre de 2026. El punto sigue en curso: esta etapa comprueba teclado, foco, semantica de controles, legibilidad y adaptacion de los recorridos indicados. No representa una auditoria completa, una certificacion ni una sesion realizada con usuarios de Colegio o Fundacion.

- Se reprodujo a 320 pixeles que Tab desde Salir enfocaba el boton Cerrar del menu oculto, situado fuera de pantalla (coordenadas horizontales -82 a -17). Escape tampoco cerraba el menu abierto. El menu movil usa ahora un dialogo nativo cerrado por defecto, con nombre, foco inicial en Cerrar, Tab/Shift+Tab dentro del menu, cierre por Escape o fondo y retorno al control de apertura. Al pasar a escritorio se cierra y recupera el desplazamiento de la pagina.
- Saltar al contenido principal aparece al recibir foco de teclado y lleva a la region del contenido. Cambiar de pagina desde el menu posiciona el foco en esa region; cambiar filtros no lo hace. La navegacion tiene un nombre accesible y sus enlaces y botones de apertura/cierre tienen al menos 44 pixeles de alto.
- Se oscurecen las etiquetas de seccion de la navegacion. Antes se midio color rgb(148,163,184) sobre blanco, con relacion de contraste aproximada 2,56; el color actual es rgb(71,85,105), sobre el mismo fondo. No se afirma verificado el contraste de todos los estados de la aplicacion.
- Se amplian a 44 por 44 pixeles las etiquetas que permiten seleccionar PDF y los botones de tres puntos. Seleccionar todos y las acciones de seleccion tienen mayor altura y contorno de foco explicito.
- Las cargas del ciclo y de biblioteca asocian la ayuda de tamano y el error de formato al campo Archivo PDF. Un archivo invalido expone aria-invalid y el aviso correspondiente. La ventana inicial de carga tambien tiene descripcion asociada.
- El recorrido de foco compartido de las ventanas descarta controles ocultos, deshabilitados o inertes. Incluye regiones de consulta desplazables y desplegables cuando son enfocables.
- Cancelar una confirmacion normal, tanto central como de biblioteca, mantiene la seleccion y devuelve el foco al boton que la abrio. Ante error, seleccion caducada o intento de eliminacion que exige comprobar su resultado, cerrar sigue actualizando la lista. Las reglas del servidor y la papelera no cambian.

### Comprobaciones realizadas

| Comprobacion | Resultado y alcance |
| --- | --- |
| Menu movil | Plataforma en 320 pixeles: Tab desde Salir pasa a Actualizar lista y no a un control oculto. Abrir enfoca Cerrar. Shift+Tab desde Cerrar va al ultimo enlace del menu; Tab desde el ultimo enlace vuelve a Cerrar. Escape y clic en el fondo cierran y devuelven el foco a Menu. |
| Cambio de seccion y tamano | Menu hacia Panel del ciclo y regreso a Documentos: region Contenido principal activa y menu cerrado. Cambiar de movil a escritorio con menu abierto lo cierra, deja body sin bloqueo de desplazamiento y enfoca el contenido. |
| Acceso directo por teclado | Primer Tab tras recargar enfoca Saltar al contenido principal, visible en un rectangulo aproximado de 229 por 48 pixeles. Enter enfoca contenido-principal; Tab siguiente va a Actualizar lista. |
| Cancelacion central y biblioteca | Se seleccionaron los 7 PDF de la central y, en otra vista, las 4 versiones actuales de biblioteca. Abrir Eliminar enfoca Cancelar. Escape conserva la seleccion y enfoca Eliminar seleccionados en ambos casos. No se confirmo ninguna eliminacion. |
| Carga y avisos | Se eligio un TXT ficticio en cada ventana de carga. Archivo PDF expone aria-invalid=true y aria-describedby resuelve a la ayuda de 10 MB y Elige un archivo PDF. No se subio el archivo. En carga del ciclo, Shift+Tab desde Area vuelve a Cancelar y Tab siguiente regresa a Area, con envio deshabilitado. Escape devuelve el foco a Subir documento. No aplica sigue deshabilitado en el selector del indicador correspondiente. |
| Adaptacion y objetivos | Documentos a 320 pixeles: ancho de contenido 305 y desplazamiento horizontal 305, sin desborde. Una etiqueta de seleccion de PDF mide 44 por 44 pixeles. La navegacion conserva desplazamiento vertical cuando lo necesita. |

Preparada la [pauta de validacion de uso](validacion-uso-documentos.md), con tareas por perfil, resultados esperados y un registro vacio para cada participante. Quedan pendientes las sesiones con personas de Colegio y Fundacion, la comprobacion con un lector de pantalla real y la revision completa de ampliacion de texto, contraste y dispositivos. La inspeccion de semantica en navegador no se presenta como prueba con tecnologia de asistencia.

Compilacion, lint sin advertencias y revision de espacios aprobados. La vista local quedo disponible en Documentos con el perfil de Plataforma. Capturas `fni-documentos-acceso-teclado.jpg` y `fni-menu-movil-accesible.jpg`.

El ultimo registro de API sigue siendo el de 100 pruebas de QA 27. No se repitieron esas suites para cambios de interfaz sin API ni migraciones nuevas. Las comprobaciones de esta etapa no modifican los PDF locales y no publican cambios en Hostinger.

## 29. Icono PDF junto al nombre del documento

Ajuste local del 23 de noviembre de 2026, a partir del comentario del participante de Plataforma: la vista se siente comoda y propone identificar visualmente los PDF. Se agrego un icono pequeno compartido por los nombres de archivo y se alinearon sus metadatos con el texto en filas, evidencias y selector de permanentes.

- [x] Compilacion y lint aprobados, sin cambios de API, nombres de archivo ni descargas.
- [x] Lista central en escritorio: icono visible junto al nombre, metadatos alineados y enlace conservado.
- [x] Los siete enlaces conservan su etiqueta Ver PDF y destino en otra pestana. El SVG esta oculto para ayudas de asistencia y no recibe foco.
- [x] Vista de 320 pixeles: contenido y desplazamiento horizontal de 305 pixeles, sin desborde. El nombre Escritura de constitucion del sostenedor.pdf se distribuye en tres lineas y mantiene el icono junto a la primera.
- [x] Captura local guardada: fni-documentos-icono-pdf.jpg. Sin cambios en los documentos de prueba ni publicacion en Hostinger.

La observacion se registro en la pauta de uso. No confirma la apertura del archivo objetivo de la primera tarea ni completa los recorridos pendientes de Colegio y Fundacion. El avance general permanece en 12 de 14 puntos.

## 30. Iconos del menu de navegacion

Propuesta local del 23 de noviembre de 2026, autorizada para probar por el usuario. Cada opcion incorpora un icono de contorno de 18 pixeles, con el mismo color del texto y separacion uniforme; Documentos usa una carpeta. Se conserva el nombre completo de cada enlace y el resaltado de la pagina activa. El componente se comparte entre escritorio y menu movil.

- [x] Compilacion, lint y revision de espacios aprobados.
- [x] Plataforma en escritorio: las diez opciones tienen icono, mantienen su nombre y altura de 44 pixeles; Documentos conserva aria-current=page y color blanco sobre el fondo activo.
- [x] Movil a 320 pixeles: etiquetas completas sin desborde, iconos de 18 pixeles y enlaces de 44 pixeles de alto. El ancho y desplazamiento horizontal del contenido son de 305 pixeles.
- [x] Los iconos tienen aria-hidden=true y focusable=false. Shift+Tab desde Cerrar enfoca Actividad; Tab siguiente vuelve a Cerrar. Escape cierra el menu y devuelve el foco a Menu.
- [x] Capturas fni-menu-iconos-escritorio.jpg y fni-menu-iconos-movil.jpg. Vista local lista para revision del usuario, sin cambios en rutas, permisos, documentos ni publicacion.

No se agregaron dependencias. Esta comprobacion visual y de teclado no sustituye la evaluacion pendiente con ayudas de asistencia ni las sesiones con Colegio y Fundacion. El avance sigue en 12 de 14 puntos.

## 31. Logo integrado en la cabecera

Ajuste local del 23 de noviembre de 2026 tras el comentario de que el logo se sentia separado de la pagina. Retirados la tarjeta, sombra y ancho minimo del logo; ahora comparte el fondo blanco de la cabecera con FNI y Belen Educa. Se conserva el archivo de marca original y su proporcion. En movil se muestra el logo con FNI; el subtitulo se muestra desde 640 pixeles. Los nombres largos de cuenta tienen un ancho acotado antes de escritorio.

- [x] Compilacion, lint y revision de espacios aprobados.
- [x] Escritorio: cabecera compacta, logo sin tarjeta ni sombra y alineado con el texto. La navegacion y el contenido conservan sus acciones.
- [x] Ancho de 320 pixeles: cabecera de 69 pixeles de alto, logo de 70 por 36, botones de 44 pixeles de alto sin solaparse; contenido y desplazamiento horizontal de 305 pixeles.
- [x] Ancho de 640 pixeles: cabecera de 73 pixeles, subtitulo y cuenta visibles; contenido y desplazamiento horizontal de 625 pixeles. El bloque de marca termina en x202 y el de cuenta empieza en x316, sin solaparse.
- [x] Capturas fni-cabecera-integrada-escritorio.jpg y fni-cabecera-integrada-movil.jpg. Disponible en la vista local para revision del usuario.

Sin cambios de autenticacion, rutas, documentos, imagen de marca ni publicacion. El punto 13 continua en curso; el avance general permanece en 12 de 14 puntos.

## 32. Descarga de seleccion con mayor presencia visual

Ajuste local del 23 de noviembre de 2026 a partir de la prueba de uso. El participante propone identificar mejor Descargar seleccionados al marcar casillas. El boton compartido usa ahora fondo oscuro, texto blanco e icono de descarga; conserva su etiqueta, estado de preparacion, bloqueos y foco visible. Eliminar y Cancelar mantienen sus estilos.

- [x] Compilacion, lint y revision de espacios aprobados.
- [x] Sin seleccion no aparece la accion. Con uno o dos PDF aparece habilitada, con fondo rgb(15, 23, 42), texto blanco y altura de 44 pixeles. El SVG no recibe foco ni agrega una etiqueta accesible.
- [x] El clic con un PDF muestra Descarga preparada. Con dos muestra Descarga preparada con 2 documentos. Cancelar seleccion oculta el boton. Se comprueba la accion y respuesta de preparacion; no se inspeccionaron nuevamente los archivos descargados.
- [x] En 320 pixeles, boton de 211 por 44 dentro del contenido, con texto completo y sin desborde horizontal: ancho y desplazamiento de 305 pixeles.
- [x] Capturas fni-descargar-seleccionados.jpg y fni-descargar-seleccionados-movil.jpg. Vista local disponible con dos PDF seleccionados para revisar la mejora.

La observacion queda registrada en la pauta de uso. La confirmacion del participante sobre la facilidad del nuevo boton y los archivos recibidos sigue pendiente. Sin cambios de API ni reglas de descarga, sin eliminaciones y sin publicacion; se mantienen 12 de 14 puntos completos.

## 33. Barra de seleccion diferenciada de las filas

Ajuste local del 23 de noviembre de 2026, autorizado por el participante tras indicar que el recuadro se pierde entre las filas blancas. La seleccion activa usa fondo gris azulado suave, borde mas visible, sombra en la barra fija y contador destacado con la etiqueta completa de documentos seleccionados. La posicion fija toma la altura real de la cabecera y se actualiza al cambiar de tamano; en anchos reducidos se mantiene la distribucion normal sin fijar la barra.

- [x] Compilacion, lint y revision de espacios aprobados.
- [x] Contador correcto para 1 documento y 3 documentos seleccionados, con peso de texto 600. Fondo rgb(241, 245, 249), borde rgb(148, 163, 184) y sombra suave.
- [x] A 1280 y 1536 pixeles, la barra comienza en y73 y la cabecera termina en y73: no queda la separacion anterior. La barra se adapta a dos lineas o una segun el espacio disponible; a 1536 mide 62 pixeles de alto.
- [x] En 320 pixeles, la cabecera medida cambia a 69 pixeles, el contador mide 206 pixeles y las acciones se apilan sin recortar etiquetas. Ancho y desplazamiento horizontal de 305 pixeles, sin desborde.
- [x] Cancelar seleccion retira las acciones y el destaque, y devuelve la barra a su posicion normal. La seleccion final de tres archivos se verifico por sus casillas mediante teclado.
- [x] Restaurada la vista habitual: barra en y73 bajo la cabecera, sin desborde horizontal. Capturas fni-barra-seleccion-destacada.jpg, fni-barra-seleccion-amplia.jpg y fni-barra-seleccion-movil.jpg.

Una primera accion automatizada dejo todos los archivos seleccionados donde se esperaba uno; se inspecciono el estado y se cancelo antes de continuar mediante teclado. No se afirma una causa ni una reproduccion manual de ese comportamiento. Se corrigio tambien la captura recortada tras cambiar el tamano usando la captura completa de la pestana.

Sin cambios en operaciones, permisos ni API, sin eliminaciones ni nuevas descargas en esta comprobacion, y sin publicacion. El participante aun debe valorar la nueva barra; el punto 13 sigue en curso y el avance permanece en 12 de 14 puntos.

## 34. Alineacion de Documentos y Revision en Colegios

Ajuste local del 23 de noviembre de 2026 tras la captura de Casa Central. En Colegios, Documentos usaba un boton compartido centrado y Revision un estilo propio sin centrado. Ambos accesos usan ahora los estilos compartidos, texto centrado y altura minima de 44 pixeles, tanto en tarjetas como en tabla. QA 22 habia cubierto las tarjetas del panel; esta revision cubre la pagina Colegios.

- [x] Compilacion, lint del archivo modificado y revision de espacios aprobados.
- [x] Casa Central en tarjetas: ambos enlaces con alineacion horizontal y vertical centrada, ancho de 310,5 pixeles y alto de 44 pixeles. La captura muestra tambien los accesos centrados de CACE.
- [x] Tabla: ambos enlaces centrados y de 44 pixeles de alto. Conservan el colegio, ciclo y destino correspondientes.
- [x] Tarjetas a 320 pixeles: ambos enlaces de 213 por 44 pixeles, con texto completo. Contenido y desplazamiento horizontal de 305 pixeles, sin desborde.
- [x] Vista habitual restaurada en Colegios. Capturas fni-colegios-botones-alineados.jpg y fni-colegios-botones-alineados-movil.jpg.

Sin cambios en datos, roles, permisos ni rutas; no se publican cambios. La valoracion del participante sigue pendiente y el avance permanece en 12 de 14 puntos.

## 35. Logos oficiales en las tarjetas de Colegios

Ajuste local del 23 de noviembre de 2026, autorizado por el participante. Incorporados los escudos de los 12 colegios desde sus paginas oficiales y el logo existente de Fundacion para Casa Central. El sitio oficial publica la marca de Fundacion y la del colegio juntas; se conserva cada PNG original y se presenta solo el escudo escolar mediante un viewport SVG, con sus proporciones originales. La procedencia, dimensiones, region visible y huella SHA-256 quedan en school-logo-sources.json.

- [x] Correspondencia de los 12 codigos con los enlaces del menu oficial, descarga de los originales e inspeccion visual de cada archivo. No se redibujan ni alteran los bytes de las marcas.
- [x] Integridad de los 12 originales, fuentes del dominio oficial y regiones visibles dentro de sus dimensiones comprobadas. Son 12 archivos distintos, 955.365 bytes en total.
- [x] Compilacion, lint de los archivos modificados y revision de espacios aprobados.
- [x] Vista local: 13 marcos de 56 por 56 pixeles, con recursos de /assets/ y sin dependencia de imagenes remotas. Nombre y codigo permanecen visibles; los escudos son decorativos para las ayudas de asistencia.
- [x] Vista habitual y escritorio de 1280 pixeles: logos redondos y el escudo vertical de CJLU visibles completos. El contenido y desplazamiento horizontal del escritorio miden 1265 pixeles, sin desborde.
- [x] Movil de 320 pixeles: CACE filtrado conserva el marco de 56 pixeles y el nombre completo en un bloque de 213 pixeles debajo del logo. Contenido y desplazamiento horizontal de 305 pixeles. Se retiro el filtro al terminar y vuelven las 13 tarjetas.
- [x] Capturas fni-colegios-logos-oficiales.jpg y fni-colegios-logos-movil.jpg. Vista habitual restaurada y disponible en Colegios.

El componente admite las equivalencias de codigos existentes y muestra las siglas si falta una marca o falla su carga; este caso de error no se provoco en navegador. Se mantienen los nombres del catalogo del portal. Sin cambios de API, datos, permisos o rutas, y sin publicacion. Pendiente la valoracion del participante; el punto 13 sigue en curso y el avance permanece en 12 de 14 puntos.

## 36. Revisar otros perfiles desde Administracion de plataforma

Implementacion local del 23 de noviembre de 2026, solicitada para que la cuenta de Plataforma pueda recorrer las vistas de Fundacion, Administrador y Colegio. Disponible desde Ver otro perfil en el menu y Revisar otros perfiles en Mi panel. Colegio requiere elegir un establecimiento. Un aviso permanente identifica la vista, el colegio y Solo lectura, con Cambiar vista y Volver a mi perfil.

### Alcance y protecciones

- La identidad y cookie reales permanecen intactas. El contexto se guarda por pestana, asociado al correo del actor; las vistas se abren recargando la pagina para separar las caches de perfil y colegio.
- El servidor valida la sesion real y exige PLATFORM_ADMIN para controlar o solicitar vistas. Proyecta un solo rol y, para Colegio, el colegio elegido; los usuarios ordinarios no pueden habilitar la funcion con cabeceras o consultas inventadas.
- Las escrituras se bloquean en cliente y servidor. Se permiten lecturas, heartbeat, salida de sesion, descarga de PDF/paquetes y preparacion de confirmaciones documentales. Los enlaces nativos de PDF transportan tambien el contexto validado.
- La sincronizacion de identidad conserva el usuario real. El control de vistas se autoriza con ese usuario aun dentro de un perfil mas limitado. El inicio y salida quedan en Actividad como Vista de perfil, sin reasignar roles a una cuenta.
- Sin migraciones nuevas. El frontend, la API y el archivo compartido de reglas deben actualizarse juntos; siguen pendientes la publicacion y las migraciones acumuladas de etapas anteriores.

### Comprobaciones realizadas

- [x] Compilacion, lint y revision de espacios aprobados.
- [x] **65 pruebas JSON y 51 Prisma: 116 aprobadas**, incluidas ocho pruebas nuevas de vistas en cada proveedor. PostgreSQL temporal detenido al terminar.
- [x] API: control reservado a Plataforma; rechazo de roles/colegios invalidos, duplicados y discrepancias entre cabeceras y URL; limites institucionales de Fundacion y Administrador; Colegio limitado a su colegio incluso en PDF directo y descarga conjunta; bloqueo de escrituras, contrasenas y recuperacion; solicitudes concurrentes de dos colegios sin mezclar contextos; rol real y auditoria conservados.
- [x] Navegador: Plataforma abre el selector desde el menu movil. Escape cancela, cierra los dialogos y devuelve el foco a Menu. Colegio exige seleccion antes de habilitar Abrir vista.
- [x] Navegador: CACE abre su panel y sus seis adjuntos de 2026. Los enlaces PDF incluyen el contexto de Colegio. Cambiar a CCOC actualiza el aviso y el contenido al colegio elegido.
- [x] Navegador: Fundacion muestra Panel de Fundacion y su menu institucional; Guardar configuracion muestra el aviso de solo lectura. Administrador muestra Panel administrativo, Usuarios, Accesos y Actividad; Usuarios contiene las 13 cuentas de Colegio y el filtro de rol solo ofrece Colegio.
- [x] Navegador: volver restaura Administracion de plataforma y sus accesos. Recargar dentro de Colegio conserva la vista y CACE. La sesion termina la comprobacion en el perfil propio, con el selector preparado en Mi panel.
- [x] Adaptacion: en 320 pixeles, ancho de contenido y desplazamiento de 305, sin desborde; la cabecera con aviso mide 198 pixeles. En escritorio de 1280 se comprobaron los menus por perfil. La vista habitual de 342 pixeles se restauro sin desborde ni dialogos abiertos.
- [x] Servicio local reiniciado en su misma carpeta. Verificados seis adjuntos activos de CACE/2026, siete evidencias activas totales, seis permanentes y una marca No aplica. La huella de db.json cambio durante el arranque; el almacenamiento actualiza meta.updatedAt al ejecutar su limpieza, incluso vacia. No se afirma identidad binaria del archivo.
- [x] Capturas validas: fni-vista-colegio-desde-plataforma.jpg y fni-mi-panel-selector-perfiles.jpg. Las capturas reescaladas y la captura recortada defectuosa no se usan como evidencia de disposicion.

Las primeras ejecuciones restringidas no pudieron conectarse a los servicios locales; se repitieron con acceso local autorizado. Se corrigieron las rutas de las pruebas nuevas y una colision de su ciclo ficticio con otro caso. Las suites finales estan completas, sin fallos ni cancelaciones. La interrupcion de conexion durante una salida de vista no se provoco; la salida contempla retorno local tras un intento acotado de registrar auditoria.

Esta herramienta facilita inspeccionar las pantallas desde Plataforma. No sustituye las sesiones con personas de Colegio y Fundacion ni la evaluacion completa con ayudas de asistencia. Sin publicacion en Hostinger; el avance original sigue en 12 de 14 puntos.

## 37. Panel del ciclo enfocado en resumen y seguimiento

Ajuste local del 23 de noviembre de 2026 tras la observacion sobre el diseno del panel y la repeticion de Avance por colegio. El detalle de avance permanece en Colegios; el panel conserva los indicadores globales y hasta cinco colegios con tareas pendientes, con el criterio de ordenacion existente. La lista indica cuantos muestra y ofrece Ver todos los colegios con el ciclo seleccionado.

- [x] Retirada la segunda lista completa de avance y las barras repetidas de las prioridades. Se muestran los logos compartidos, un motivo principal y accesos Documentos y Revision con los estilos actuales.
- [x] Tarjetas de resumen blancas con acento de color, etiquetas legibles y distribucion de dos columnas desde pantallas medianas. Eliminadas las cifras duplicadas del aviso de estado del ciclo.
- [x] Retirado el gran espacio reservado al consolidado de un ciclo abierto. Los resultados de un ciclo cerrado se conservan. Observaciones y bloqueos usa un mensaje compacto cuando no hay registros y la etiqueta en espanol hallazgos abiertos; los registros con datos se presentan como filas con acceso al indicador.
- [x] Configuracion del ciclo movida al final en un desplegable de teclado. Nuevo ciclo lo abre y lleva al formulario; Cancelar nuevo ciclo restaura los datos del ciclo elegido. Campos con etiquetas asociadas. Comparadas con la copia anterior, las seis acciones de cambio, restauracion, edicion, guardado, cierre y reapertura conservan sus funciones.
- [x] Compilacion, lint del archivo modificado y revision de espacios aprobados. Sin cambios de API, almacenamiento ni permisos; no se repitieron las suites de API de QA 36 para este ajuste de interfaz.
- [x] Navegador en vista Fundacion: cinco prioridades de trece, sin Avance por colegio, configuracion inicialmente cerrada y enlaces con el colegio y ciclo correspondientes. Documentos de CACE abre los seis PDF de 2026; Revision abre CACE/2026. Ver todos los colegios abre las trece tarjetas con el avance completo.
- [x] Nuevo ciclo abre el editor, propone un identificador disponible y muestra sus campos. Cancelar restaura 2026; Enter cierra el desplegable. No se crean, editan ni cierran ciclos durante esta comprobacion.
- [x] Seleccionar Demostracion de ciclo cerrado muestra su consolidado; volver a 2026 restaura el panel operativo. Se conservan las restricciones de la vista Solo lectura.
- [x] Adaptacion a 1280 pixeles: contenido y desplazamiento de 1265 sin desborde. A 320 pixeles: contenido y desplazamiento de 305; acciones de 44 pixeles de alto y etiqueta 78 pendientes de 14 pixeles en una linea. Vista habitual restaurada, sin errores de consola registrados, con el panel Fundacion/2026 listo para revisar.
- [x] Captura final fni-panel-ciclo-simplificado.jpg guardada desde la vista habitual, con resumen, cinco prioridades y aviso compacto. Las capturas de escritorio reescaladas no se usan para valorar nitidez.

El orden de prioridades no cambia su ponderacion; se filtran colegios sin tareas pendientes y se limita la presentacion a cinco. Los casos sin colegios pendientes y con hallazgos cargados no se provocaron en navegador; se revisaron sus ramas de interfaz y la compilacion. No sustituye las pruebas de uso con participantes ni una evaluacion completa de accesibilidad. Disponible localmente, sin publicacion; se mantienen 12 de 14 puntos completos.

## 38. Revision transversal de los perfiles

Revision local del 23 de noviembre de 2026 solicitada para extender los criterios de calidad a todos los perfiles. La ficha unica, matriz de criterios, doce grupos de hallazgos y cobertura de las 18 rutas quedan en [Revision de usabilidad por perfiles](revision-usabilidad-perfiles.md); las mediciones estan en [registro estructurado](qa/revision-perfiles-20261123.json).

- [x] Recorridos por Plataforma, Administrador, Fundacion, Colegio e Ingreso; 26 registros iniciales y 66 posteriores, incluidos escritorio y 320 pixeles. Sin asociaciones faltantes, desbordes del documento ni ids duplicados en el registro posterior, con el alcance y limites explicados en la ficha.
- [x] Compilacion, lint y revision de espacios aprobados; 65 pruebas JSON y 51 Prisma, **116 en total**. Base temporal detenida.
- [x] Tarjetas compartidas, paneles simplificados, lenguaje consistente, etiquetas y grupos asociados, actividad legible, catalogo utilizable con teclado, mensajes accesibles y confirmaciones de operaciones amplias.
- [x] Ingreso movil adelantado y recuperacion con dialogo, Escape y retorno del foco. No se envian solicitudes ni se cambian credenciales en la inspeccion.
- [x] Cuenta devuelta a Plataforma, sin vista simulada ni dialogos abiertos. Disponible localmente; sin publicacion.

Siguen pendientes las sesiones de participantes, la evaluacion completa con ayudas de asistencia, otros errores de red y produccion. Se mantienen 12 de 14 puntos completos del plan original.

## 39. Seguridad y privacidad en todos los perfiles

Ficha unica: [UX-SEGURIDAD-20261123](seguridad-privacidad.md). Evidencia: [registro de comprobaciones](qa/seguridad-privacidad-20261123.json). Fecha: 23 de noviembre de 2026. Solo entorno local y datos de demostracion.

- [x] Secciones Acceso a mi cuenta y Privacidad y datos disponibles para Plataforma, Administrador, Fundacion y Colegio. La cuenta real se identifica en el resumen; colegio visible solo cuando corresponde.
- [x] Vistas de Fundacion, Administrador y Colegio con tres campos y envio desactivados; identidad real separada del perfil observado; regreso directo a seguridad propia comprobado, incluida la vista Colegio a 320 pixeles.
- [x] Mostrar/ocultar, ayuda persistente, validacion vacia, foco en el primer error y recorrido de teclado comprobados sin introducir claves nuevas en navegador. Campos de alta y restablecimiento inicialmente vacios y con la misma ayuda.
- [x] Nuevas claves de 15 a 128 puntos de codigo; rechazo de claves obvias, demasiado largas, datos mal formados y clave actual incorrecta; intentos invalidos sin alterar sesiones ni credenciales. Login de claves existentes conservado. Cambio personal conserva esta sesion y cierra solo las demas de esa cuenta; restablecimiento administrativo en Prisma revoca las del destinatario.
- [x] Compilacion, lint y revision de espacios correctos; 71 pruebas JSON/unitarias y 55 Prisma, **126 en total**. Migraciones y datos de prueba en PostgreSQL temporal, detenido al finalizar.
- [x] Revision de acceso/privacidad con cuentas de demostracion de los cuatro perfiles en escritorio; acceso/privacidad Colegio y su vista de prueba a 320 pixeles, sin desborde de pagina. Campos con etiquetas y controles de 44 pixeles en el registro movil. 18 observaciones validas en la evidencia; tres mediciones preliminares se descartaron por un selector que leia el menu lateral y se repitieron sobre el panel correcto.
- [x] Privacidad explica categorias de datos y cuidados al cargar/descargar PDF; contacto y aviso institucional pendientes, sin formulario ficticio ni recepcion de documentos sensibles. Cuestionario interno actualizado para la Fundacion.
- [x] Cuenta de Plataforma restaurada, sin vista de prueba ni dialogos abiertos, campos vacios y tamano habitual del navegador restaurado. Capturas finales guardadas.
- [ ] Validar las tareas con personas usuarias y completar la evaluacion con ayudas de asistencia.
- [ ] Recibir/aprobar responsable, contacto, bases del tratamiento, permisos, conservacion, proveedores y procedimiento de derechos; publicar aviso y canal institucional atendido.
- [ ] Coordinar los siguientes controles de autenticacion con TI y revisar/publicar en Hostinger.

No se declara cumplimiento legal, certificacion ISO ni conformidad integral con WCAG, ASVS o NIST. El plan original de Documentos conserva 12 de 14 puntos completos; esta ficha agrega una mejora transversal con sus propios pendientes.

## 40. Retirar la exportacion tecnica de Mi colegio

24 de noviembre de 2026. La persona usuaria identifico como innecesaria la opcion JSON en el panel del colegio. Se retira el bloque Opciones avanzadas y su boton, junto al generador de descarga que solo utilizaba esa accion. Se aplica el criterio de mostrar acciones que correspondan a la tarea de quien usa la pantalla.

- [x] Compilacion y lint correctos. No se agregan pruebas automatizadas para esta eliminacion de interfaz de bajo impacto.
- [x] Panel local actualizado en la vista Colegio / Casa Central / ciclo 2026: ya no contiene Opciones avanzadas ni Exportar datos (JSON); Progreso por area sigue presente y no hay desborde horizontal.
- [x] Se conserva la vista y colegio elegidos por el usuario. Captura: `fni-colegio-sin-exportacion-tecnica.jpg`.

Cambio local, pendiente de publicacion con el resto de las mejoras.

## 41. Iconos de areas en los formularios

24 de noviembre de 2026. La persona usuaria solicito iconos para reconocer las areas en los formularios de Colegio, Fundacion y Administracion. Se agrega un componente compartido de seis iconos de linea, con el estilo del menu principal, junto al nombre de cada area y al titulo del area elegida. Los nombres se conservan y los iconos se excluyen del nombre accesible por ser decorativos.

- [x] Formulario de Colegio y formulario compartido de Fundacion/Administrador con el mismo mapa de iconos y titulo de area de nivel 2.
- [x] Seleccion expuesta con `aria-pressed`; controles de area con alto minimo de 44 pixeles y espacio entre icono y texto.
- [x] Navegacion por teclado por las seis areas en las vistas Colegio, Fundacion y Administrador: 18 selecciones comprobadas. En cada una aparecen seis iconos de menu, el titulo conserva su nombre y su icono coincide con el seleccionado. Sin desborde horizontal a 1552 pixeles en las comprobaciones realizadas.
- [x] Compilacion y lint correctos. No se agregan pruebas automatizadas para este ajuste visual de bajo impacto.
- [ ] Validar la adaptacion en otros anchos, en movil y con personas usuarias; no se considera realizada esa comprobacion en este bloque.

Las vistas se inspeccionaron en modo de solo lectura con Casa Central/ciclo 2026, sin editar respuestas ni archivos. La inspeccion termino en el formulario de la vista Administrador, area Otros. La captura mostrada durante la revision de Colegio queda en la conversacion; no se genero un archivo de captura final para este bloque. Se trata de una mejora local pendiente de publicacion, no de una certificacion ISO ni de una evaluacion completa de accesibilidad.

## 42. Preparacion y ensayo de la demostracion local

30 de noviembre de 2026. Se prepara la presentacion local antes de la aprobacion para publicar. Apertura y alcance en [Preparacion de la demostracion](preparacion-demo-local.md).

- [x] Acceso `Abrir FNI demo.cmd` probado desde el interprete de Windows, con apertura de navegador desactivada durante la comprobacion. Inicia una API separada en `127.0.0.1:4318`, comprueba su identidad y prepara datos una sola vez. Reapertura desde proceso detenido, reutilizacion del mismo servidor y conservacion de notas/estado verificadas.
- [x] Siete PDF validos, de una pagina, marcados como ficticios. Guia de tres paginas renderizada y revisada visualmente, con guion, preparacion y pauta para registrar decisiones. Documento de observaciones editable, credenciales exclusivamente locales y procedimiento posterior a la aprobacion disponibles en `demo-local`.
- [x] Compilacion y lint correctos. Suite JSON/unitaria 71/71 y Prisma 55/55: 126 en total. Migraciones probadas con PostgreSQL temporal; servicio temporal detenido al terminar.
- [x] Ensayo API con PDF validos: multiples archivos, bytes/nombres conservados, descarga individual y conjunta, eliminacion multiple, recuperacion, retiro/restauracion de biblioteca, revinculacion y evidencia cerrada conservada. Aislamiento de colegio y bloqueos de vistas/ciclos cerrados comprobados. Los documentos del escenario se recuperan al terminar.
- [x] Ensayo de navegador: filtro de colegio y busqueda, descarga individual con comparacion de bytes, descarga conjunta, eliminacion de dos archivos y restauracion de ambos desde Papelera, carga de un PDF nuevo con nombre original, retirada del archivo auxiliar a Papelera, revision/cancelacion de la confirmacion de un permanente con dos usos abiertos y uno cerrado, y consulta de ciclo cerrado con dos enlaces de descarga y carga bloqueada.
- [x] Vista Colegio/CACE en modo de consulta: seis iconos de area y nombre largo Formacion y Convivencia a 320 pixeles, sin desborde y con botones de 44 pixeles. Comprobacion especifica de esa vista; no cierra la evaluacion movil completa pendiente de QA 41.
- [x] Regreso al perfil real de Plataforma y a Documentos sin seleccion ni dialogos. Comprobacion de escritorio a 1280 pixeles, cinco PDF visibles entre dos colegios, sin desborde. Tamano habitual restaurado y pestana de demostracion conservada.
- [x] Carpeta local y scripts de demostracion excluidos de la imagen de produccion; datos, sesiones y credenciales locales excluidos de Git. Correo SMTP desactivado en el proceso de demostracion. Sin intervencion en Hostinger.

Evidencia tecnica en [registro de preparacion](qa/preparacion-demo-20261130.json); resultados detallados y captura en `demo-local/qa`. El PDF auxiliar de la carga queda recuperable en la Papelera del entorno ficticio y el acta reservada para mostrar en vivo sigue disponible en disco sin precargarse.

La aprobacion institucional, las tareas con participantes, la evaluacion completa de accesibilidad, la comprobacion del servidor real y el ensayo de restauracion del respaldo de produccion siguen pendientes. No se considera publicada esta version ni completados los puntos 13 y 14 del plan original por este ensayo tecnico.

## 43. Tarjetas y filtros de Usuarios

30 de noviembre de 2026. Ajuste solicitado para ambos elementos de la pantalla: las cuatro tarjetas reutilizan MetricCard, con fondo blanco y acento de color como los otros paneles. El contador de resultados pasa debajo de la fila de filtros para no desplazar Rol y Estado.

- [x] Compilacion y lint correctos; revision de espacios sin errores. Sin cambios en cuentas, permisos ni datos.
- [x] Navegador de demostracion a 1280 pixeles: Buscar, Rol y Estado comparten la misma coordenada vertical y un alto de 44 pixeles. Las cuatro tarjetas muestran 25 usuarios, 25 activos, 0 invitados y 0 deshabilitados.
- [x] Busqueda Emanuel: 1 de 25; rol Colegio: 13 de 25; estado Invitado: 0 de 25. Filtros restaurados a Todos y busqueda vacia al terminar; contador con rol de estado para anunciar cambios.
- [x] A 320 pixeles, tarjetas y filtros se apilan sin desborde del documento; los tres campos conservan 44 pixeles de alto y la tabla mantiene su desplazamiento interno. Tamano habitual restaurado.

Evidencia en `demo-local/qa/Usuarios filtros y tarjetas.json`; captura `fni-usuarios-filtros-tarjetas.jpg`. Cambio disponible en la demostracion local, pendiente de publicacion. Esta comprobacion visual no sustituye la validacion con personas usuarias ni una evaluacion completa de accesibilidad.

## 44. Accion visible Ver PDF y alineacion

30 de noviembre de 2026. Se agrega Ver PDF con icono de ojo junto a Descargar en el componente compartido de acciones. El nombre del archivo conserva su enlace. Ambas acciones tienen 44 pixeles de alto, texto visible y foco de teclado; Ver PDF anuncia que abre otra pestana. Las filas reservan espacio para las acciones y los formularios las ordenan en columna cuando el ancho es reducido.

- [x] Compilacion y lint correctos. Cambio de interfaz sin modificar rutas de archivos, permisos ni almacenamiento; no se agregan pruebas automatizadas que repitan el marcado.
- [x] Ver PDF abre Anexo de infraestructura 2026.pdf en otra pestana y el visor muestra su contenido ficticio. La pestana auxiliar se cierra al terminar. Descargar mantiene la descarga individual; el archivo descargado coincide byte por byte con el ejemplo de origen.
- [x] Catalogo de Documentos revisado a 1280, 1024 y 320 pixeles. Acciones alineadas y con la misma altura; en el ancho menor pasan a otra linea sin superposicion ni desborde horizontal.
- [x] Documentos por ciclo y Permanentes comprobados a 1280 y 320 pixeles. Ver PDF disponible en cada fila, sin superposicion de acciones ni desborde del documento.
- [x] Formulario compartido de Fundacion/Administrador revisado a 1280, 1024 y 320 pixeles; formulario Colegio/CACE en vista de consulta a 1280 y 320. En movil, Ver PDF y Descargar quedan con el mismo ancho en una columna y Mas acciones a su lado. En escritorio, las acciones comparten la misma linea y altura.
- [x] Menu Mas acciones abre y se cierra con Escape desde su opcion enfocada; no se reemplazan ni eliminan documentos. Regreso al perfil real de Plataforma y a Documentos, sin seleccion ni dialogos; tamano habitual del navegador restaurado.

Evidencia en `demo-local/qa/Ver PDF y alineacion.json`; captura `fni-documentos-ver-pdf.jpg`. La demostracion local queda actualizada. Publicacion y validacion completa con personas usuarias pendientes.

## 45. Usuarios: listado completo y formularios en ventanas

30 de noviembre de 2026. Se aplica la propuesta aprobada: listado a todo el ancho, creacion y edicion en una ventana, acciones secundarias por persona y fichas cuando el ancho no permite una tabla legible. La fecha de actualizacion pasa al detalle; se retira la edicion silenciosa al pulsar una fila.

- [x] Tabla sin ancho minimo forzado ni desplazamiento horizontal. Usuario/correo, perfil, colegio, estado y acciones disponibles en escritorio; la vista Administrador omite perfil y su filtro porque solo gestiona cuentas Colegio.
- [x] Crear usuario y Editar abren ventanas con etiquetas, errores junto a los campos, foco en el primer campo invalido, Cancelar y accion de guardado. Error de guardado conserva el formulario y los datos escritos.
- [x] Cancelar, cerrar y Escape avisan si hay cambios sin guardar. Seguir editando los conserva; Descartar cierra. Segundo Escape cancela el aviso y mantiene la ventana abierta. Tab y Shift+Tab permanecen dentro de la ventana y el foco vuelve al boton al cerrar.
- [x] Menu por persona con Restablecer contrasena y Desactivar/Reactivar. Restablecimiento vacio muestra el error asociado y enfoca el campo; no se introducen claves nuevas. Desactivar muestra nombre, correo y efectos; cancelar conserva el estado. La cuenta propia no ofrece estas acciones secundarias.
- [x] Paginacion de 10 usuarios por defecto y selector de cantidad. Comprobadas las paginas 1 y 2, 25 filas, busqueda Emanuel, estado Invitado sin resultados y retorno a primera pagina al filtrar. Los filtros permanecen al cerrar las ventanas y al guardar una edicion.
- [x] Revision de Plataforma a 1280, 1024 y 320 pixeles: sin desborde horizontal. Tabla en escritorio, fichas en anchos menores y campos de filtros de 44 pixeles. Ventana de creacion a 320 con colegio condicional: ancho interno igual a su desplazamiento, sin desborde.
- [x] Copia Prisma temporal con migraciones y datos de ejemplo: edicion de nombre guardada, persistente al actualizar y restaurada al nombre original. Vista Administrador en consulta con 13 cuentas, Crear desactivado, sin filtro Perfil y detalle no editable. Retorno a Plataforma; servicios temporales detenidos y PostgreSQL sin servidor activo.
- [x] Compilacion, lint y revision de espacios correctos. Sin cambios en API, esquema, almacenamiento ni permisos del servidor. La opcion de color de ConfirmActionDialog conserva su comportamiento anterior por defecto.
- [x] Demostracion principal actualizada en 4318, sin dialogos ni filtros activos y cantidad restaurada a 10. La limitacion previa de gestion de cuentas en almacenamiento JSON se muestra con un mensaje comprensible, sin nombres de configuracion tecnica.
- [ ] Completar el alta de una cuenta con contrasena y el restablecimiento positivo en una validacion manual autorizada del entorno conectado. En navegador se probaron formularios, validaciones y guardado de edicion; no se cambiaron credenciales ni se concedieron nuevos permisos.

Evidencia en `demo-local/qa/Usuarios ventanas y listado.json`; capturas `fni-usuarios-listado-completo.jpg` y `fni-usuarios-crear-ventana.jpg`. La demo de Documentos conserva sus funciones de carga y recuperacion; la gestion de cuentas en su almacenamiento JSON sigue sin permitir guardar. No se ha publicado esta version ni completado la validacion de uso con participantes.

## 46. Actividad y seguridad: seguimiento y trazabilidad documental

30 de noviembre de 2026. Ficha única y criterios: [UX-ACTIVIDAD-20261130](actividad-seguridad.md). Evidencia de navegador: [registro de comprobaciones](qa/actividad-seguridad-20261130.json), también disponible en `demo-local/qa/Actividad y seguridad.json`. Solo desarrollo y demostración local con datos ficticios.

- [x] Seguimiento de colegios separado del historial de documentos y de las señales. Solo Plataforma dispone de Auditoría general. Solicitudes de recuperación trasladadas a Accesos con estado vacío compacto; su consulta y atención respetan las cuentas gestionables del Administrador.
- [x] Solo acciones guardadas de cuentas Colegio cuentan como trabajo; latidos, ingresos, consultas de PDF y acciones del dueño/administradores quedan fuera. Estado actual del formulario diferenciado del período de cambios. En la demo: 13 colegios y filtro CACE con borrador/78 pendientes, sin atribuirle las consultas del dueño.
- [x] API JSON y PostgreSQL: vistas y descargas individuales, cada PDF de un paquete con operación compartida, nombre tras eliminar, solicitud previa con nombre/identificador y resultado posterior separados, permisos entre colegios, acceso anónimo y bloqueo de auditoría general para Admin. Registros de vista de perfil conservan la cuenta real, conforme a las pruebas de perfil existentes.
- [x] Consulta con 270 eventos: permisos y período aplicados antes de contar/paginar; páginas completas más allá del antiguo límite de 200. Fechas de Chile, cambio de hora, selección inválida y parámetros de búsqueda maliciosos comprobados. Solicitudes de recuperación de Plataforma ocultas para Admin en los endpoints nuevo y compatible.
- [x] Señales con ventana móvil y documentos distintos; caso positivo de 30 descargas diferentes en la consulta aislada. Repetir el mismo PDF no activa la señal de 20 archivos. Interfaz explica revisión humana y criterios iniciales; sin bloqueo automático ni simulación de incidentes en la demo principal.
- [x] Falla inducida de almacenamiento: PDF y eliminación bloqueados antes de ejecutarse; documento conservado. Transferencia interrumpida no se marca completada ni registra resultados duplicados. Copia firmada detecta edición, línea truncada y retiro completo del último registro.
- [x] Respaldo operativo JSON y Prisma en entorno temporal: los tres archivos de `audit-proof` se conservan y la copia se verifica al abrirla. El manifiesto Prisma informa su inclusión. Comprobación sin escrituras concurrentes; no acredita restauración ni permisos de producción. PostgreSQL temporal detenido al terminar.
- [x] 82 pruebas JSON/unitarias y 60 PostgreSQL: **142 aprobadas**. Compilación, lint y revisión de espacios correctos. Índices nuevos aplicados en PostgreSQL temporal; no se cambió el servidor de Hostinger.
- [x] Navegador: abrir y descargar Anexo genera registros separados con cuenta, colegio, ciclo y entrega del servidor. Descarga idéntica al PDF de origen por SHA-256. Búsqueda/acción deja un registro y restablece página; segunda página consultable; detalle y criterios se abren con Enter. Período invertido con teclado muestra error y oculta datos anteriores; Restablecer filtros recupera resultados.
- [x] Escritorio 1280, historial de Administrador a 1024 y vistas Plataforma/Administrador a 320 píxeles sin desborde horizontal. Filtros y botones de vistas de 44 píxeles; documentos y detalle se redistribuyen. Vista Administrador de consulta con tres accesos y aviso Solo lectura. Accesos solo se inspeccionó en escritorio en esta etapa.
- [x] Demostración final en perfil real de Plataforma, Seguimiento de colegios, búsqueda vacía, todos los colegios, 13 filas y sin diálogos. Tamaño habitual restaurado; sin errores de consola en la inspección. Documentos, cuentas y observaciones conservados durante el reinicio verificado; solo cambian los registros/sesiones y la fecha operativa del almacenamiento.
- [ ] Validar tareas, comprensión y utilidad de las señales con el equipo de Fundación y personas de Colegio. Completar accesibilidad con ayudas de asistencia y otras condiciones de red.
- [ ] Acordar con TI responsables, criterios, conservación, permisos restringidos, copia externa y restauración de producción. Revisar capacidad y crecimiento del historial. No hay notificaciones automáticas ni gestión persistente de casos de señales.
- [ ] Revisar/aprobar la versión, respaldar, aplicar migraciones pendientes y publicar en Hostinger con sus comprobaciones.

Capturas revisadas: `fni-actividad-historial-documentos.jpg` y `fni-actividad-seguimiento-colegios.jpg`. La atribución identifica cuentas, no demuestra intención ni identidad de una persona que comparte credenciales. La entrega HTTP tampoco demuestra lectura del PDF. No se declara certificación ISO, conformidad completa con WCAG/ASVS ni cumplimiento legal. El plan original de Documentos conserva **12 de 14** puntos completos.

## 47. Actividad: separar tareas y aclarar los registros

30 de noviembre de 2026. Iteración de [UX-ACTIVIDAD-20261130](actividad-seguridad.md) después de que el usuario identificara confusión en el evento Historial consultado, el enlace al formulario y el contador de accesos denegados. Sustituye la presentación de seguimiento/pendientes descrita en QA 46; mantiene sus controles y pendientes. Evidencia: [inspección y casos de interfaz](qa/actividad-claridad-20261130.json).

- [x] Actividad de colegios muestra solo acciones guardadas, cuenta y fecha. Se retiran estado del formulario, pendientes/observaciones y Revisar colegio. Ver actividad filtra en el mismo módulo y enfoca Cambios guardados, también cuando el colegio ya está seleccionado.
- [x] Historial consultado explica quién consultó qué vista y el filtro de colegio; Ver detalle muestra período, filtros registrados, búsqueda aplicada y página. La búsqueda libre no se conserva. Identificadores y conexión quedan en Datos técnicos, disponible para Plataforma y cerrado inicialmente. Apertura/cierre con Enter comprobados.
- [x] Contadores, filtros y eventos separados para Accesos bloqueados por permisos y Archivos no disponibles. Los eventos antiguos con resultado NOT_FOUND se interpretan sin modificar el historial almacenado. No se cuentan ni activan señales como rechazos por permisos.
- [x] Ver registros de una señal filtra cuenta, tipo de acciones e intervalo exactos; servidor valida el contexto y conserva permisos/paginación. Volver a señales restaura la vista. Los cambios de filtros retiran el contexto de señal para no dejar restricciones ocultas.
- [x] **84 pruebas JSON/unitarias y 60 PostgreSQL: 144 aprobadas**, incluidas separación antigua/nueva, ausencia de falsos positivos, consulta precisa de origen, metadatos de consulta e aislamiento entre colegios. Compilación, lint y revisión de espacios correctos. PostgreSQL temporal detenido.
- [x] Caso positivo de navegador en una copia aislada con 33 eventos ficticios: 20 descargas, 1 consulta de PDF, 5 bloqueos, 4 archivos ausentes (2 antiguos y 2 nuevos) y 3 cambios guardados. Aparecen 2 señales; Ver registros devuelve solo 20 descargas o solo 5 bloqueos. Filtro Archivo no disponible devuelve 4 y 0 bloqueos. Actividad de Colegio muestra 3 acciones de la cuenta, sin información de evaluación.
- [x] Copia de prueba cerrada y proceso detenido tras verificar puerto, identidad y carpeta temporal. La demo principal no recibió estos eventos ficticios. Documentos, cuentas y observaciones conservados en sus 12 archivos comprobados; se excluye únicamente la fecha operativa del almacenamiento de la comparación.
- [x] Inspección de Plataforma en escritorio y a 1024/320 píxeles, sin desborde. En 1024 se detectó un número desplazado por título de dos líneas; corregido reservando altura de títulos solo en esta pantalla y repetida la medida: los valores de cada fila comparten posición vertical. Filtros móviles de 44 píxeles.
- [x] Vista Administrador de consulta a 320 píxeles, sin auditoría general ni enlaces al formulario y sin desborde. Regreso a Plataforma. Demo final en Actividad de colegios, 13 colegios, filtros restablecidos, sin vista simulada ni diálogos, tamaño habitual restaurado y sin errores de consola en la inspección.
- [ ] Validar comprensión y tareas con personas usuarias, completar accesibilidad y revisar criterios/conservación/infraestructura con TI; se conservan los pendientes de QA 46.
- [ ] Aprobar y publicar la versión acumulada en Hostinger con migraciones y comprobaciones de producción.

Capturas: `fni-actividad-sin-formulario.jpg` y `fni-permisos-y-archivos-no-disponibles.jpg`. Los resultados positivos de señales son exclusivamente pruebas ficticias; no indican incidentes reales. Los puntos originales de Documentos se mantienen en **12 de 14**. Esta iteración aplica el registro de hallazgos, corrección y comprobación de la guía adoptada; no declara una certificación ISO ni conformidad integral con WCAG/ASVS.

## 48. Accesos del escritorio y material para presentar

1 de diciembre de 2026. Solicitud: acceso rápido a la demo, indicaciones para presentar los cambios y archivos para cargar. Preparación en [la guía local](preparacion-demo-local.md#Acceso-desde-el-escritorio-y-material-actualizado). Sin cambios en funciones de la web ni publicación.

- [x] Escritorio: FNI - Abrir demo enlaza al lanzador de este proyecto con el directorio de trabajo correcto; FNI - Archivos de prueba abre la carpeta preparada. FNI - Presentación contiene guía, guion y archivos. La carpeta FNI preexistente y su archivo RAR se conservan.
- [x] Acceso real ejecutado desde la demo apagada: inicia el servicio en 127.0.0.1:4318. Segunda apertura reutiliza el mismo proceso; identidad y carpeta de datos comprobadas. Durante el ensayo se desactiva únicamente la apertura del navegador mediante una variable temporal, restaurada al terminar.
- [x] Nueve PDF nuevos de una página, explícitamente ficticios y sin datos personales, todos menores de 10 MB: tres del ciclo, tres de permanentes/versiones, dos de otro colegio y uno de recuperación. Carpetas y texto explican dónde cargarlos y qué comprobar; no se suben automáticamente a la web.
- [x] Guía de cuatro páginas para 15 a 20 minutos y guion en texto con los cambios actuales. Distingue un archivo por carga de varios por indicador, vistas de solo lectura, límite de guardado de cuentas de la demo, actividad propia/colegios y bloqueos/archivos no disponibles. La apertura de Crear usuario se indica tras volver al perfil propio.
- [x] Diez PDF y trece páginas renderizadas. Cuatro páginas de la guía inspeccionadas y hoja de contacto de nueve ejemplos revisada; última corrección de la cuarta página renderizada e inspeccionada de nuevo. Sin superposición ni recorte en la revisión.
- [x] Trece archivos visibles del paquete copiados y comparados por SHA-256 en escritorio. El manifiesto de control se conserva solo dentro del entorno de trabajo. Datos y notas de la demo conservados en los 12 archivos comprobados; se excluye la fecha operativa de actualización.
- [x] Revisión de espacios correcta. No se repiten suites de API: esta entrega agrega material y accesos, sin modificar la aplicación. Las funciones de la web conservan el alcance de sus comprobaciones anteriores.
- [ ] Realizar el recorrido con la Fundación, recoger observaciones y registrar la aprobación de la versión y las condiciones para publicar.

Evidencia local en `demo-local/qa-presentacion-20261201/`: `escritorio.json`, `verificacion.json`, páginas renderizadas y contacto de archivos. Los ejemplos y las credenciales son exclusivamente de demostración local. El avance original de Documentos permanece en **12 de 14**, con validación humana y publicación pendientes.

## 49. Edición opcional desde otro perfil en la demo

**UX-DEMO-PERFILES-20261201**, 1 de diciembre de 2026. Persona y tarea: el dueño necesita presentar y probar formularios y documentos desde Colegio, Fundación o Administrador sin cambiar de cuenta. Alcance: demostración local en 127.0.0.1:4318 con datos ficticios. Ficha única de esta mejora; no modifica los permisos de las cuentas publicadas.

| Criterio de aceptación | Resultado y evidencia |
| --- | --- |
| Elegir explícitamente si se permiten cambios | Verificado en navegador: casilla Permitir cambios en esta demo inicialmente desmarcada, también en Mi panel. Activar muestra aviso azul, perfil/colegio y responsable; Cambiar vista permite volver a Solo lectura. |
| Guardar con los permisos del perfil seleccionado | Verificado por HTTP: respuesta y PDF del colegio elegido se guardan; otro colegio y operaciones de otro rol devuelven 403. Eliminación y restauración funcionan, y regresar a lectura rechaza escrituras. |
| Conservar la cuenta real en el historial | Verificado por HTTP y registro local: actor Plataforma, contexto de rol/colegio y allowChanges. No se atribuye el ensayo a una cuenta Colegio ni aumenta su trabajo registrado. |
| Mantener el modo fuera de producción y de cuentas comunes | Verificado: requiere cuenta Plataforma, entorno no productivo, dos indicadores explícitos de demo, JSON y escucha 127.0.0.1. Producción, PostgreSQL, otra escucha y cuenta Colegio rechazan el modo aunque se manipule la solicitud. Cada petición vuelve a validar estas condiciones. |
| Limitar la edición a formularios y documentos | Verificado: lista única de métodos/rutas compartida por cliente y servidor; cuentas, contraseñas, recuperación, administración de ciclos y semillas siguen bloqueadas. Las restricciones del rol, estado de envío y ciclos cerrados se mantienen en las operaciones existentes. |
| Completar una tarea real de interfaz | Navegador Colegio/CACE: carga de Prueba de edición de perfil - ficticio.pdf en REX/2026, confirmación de éxito y nombre original; envío a Papelera, restauración visible, eliminación recuperable final. Se conservan los cuatro adjuntos originales del ciclo y los PDF de otros colegios. |
| Poder leer y operar la nueva opción en ancho reducido | Diálogo a 320 píxeles sin desborde horizontal; etiqueta completa, ayuda asociada y controles principales de 44 píxeles. Retorno a Solo lectura comprobado también en ese ancho. Tamaño habitual restaurado. No sustituye evaluación completa de accesibilidad. |
| Facilitar la presentación | Guía y guion actualizados con activación, salida, responsabilidad y límites; cuatro páginas renderizadas e inspeccionadas. Nueve PDF reservados para cargar conservados sin precarga. Copia de los materiales actualizados al escritorio y comparación de hashes. |

- [x] **92 pruebas JSON/unitarias y 60 PostgreSQL: 152 aprobadas**, incluidas ocho pruebas nuevas de política/HTTP. PostgreSQL temporal detenido. Lint, TypeScript, compilación y revisión de espacios correctos. Tras corregir una frase contradictoria de Mi panel se repiten lint y compilación; las reglas de API no cambian después de sus suites.
- [x] La demo principal se actualiza conservando sus datos. El PDF auxiliar del ensayo queda recuperable en Papelera; los nueve ejemplos nuevos de la presentación siguen en disco. Antes y después de preparar la versión final se comparan 13 archivos de datos/notas, excluyendo solo la fecha operativa de almacenamiento. No se borran registros de auditoría para ocultar el ensayo.
- [x] Empaquetado Docker revisado para incluir los módulos compartidos de política de vista y contraseña que importa el servidor. Imagen no construida ni desplegada en esta entrega; NODE_ENV=production mantiene las vistas en consulta.
- [x] Fin del recorrido en la cuenta real de Plataforma, sin vista simulada, selección ni diálogo. Demo disponible para F5.
- [ ] Recorrido y aprobación de la Fundación, pruebas completas con ayudas de asistencia y entrega de la versión en Hostinger. Permanecen los puntos 13 y 14 del plan original de Documentos, **12 de 14** completos.

Referencias aplicadas: proceso de tarea/criterios/corrección/evidencia de ISO 9241-210 adoptado internamente; inspección seleccionada de WCAG 2.2 (etiquetas, redistribución y controles) y autorización/registro de ASVS. No acredita certificación ni conformidad completa. Evidencia en [registro de comprobaciones](qa/demo-perfiles-edicion-20261201.json) y `demo-local/qa/Edicion de perfiles demo.json`; capturas `fni-demo-edicion-perfil.jpg` y `fni-demo-edicion-opcion.jpg`.

## 50. Carga de varios PDF al mismo indicador

**UX-CARGA-MULTIPLE-20261201**, 1 de diciembre de 2026. Persona/tarea: Colegio o Fundación necesita adjuntar varios archivos del mismo indicador, por ejemplo antecedentes de matrícula, sin repetir la selección de colegio/ciclo/indicador para cada PDF. Hallazgo del usuario: Documentos solo ofrecía un archivo por carga, mientras el formulario ya tenía selección múltiple automática.

Alcance: ventana compartida para Documentos central, Por ciclo y Agregar PDF de evaluación/formulario/revisión. Selección explícita y acumulativa, lista previa con Quitar/Quitar todos, carga secuencial por archivo, resultado y reintento de pendientes. Los permanentes y el reemplazo de una versión siguen siendo individuales. No se cambian API, base de datos, roles ni auditoría.

| Criterio de aceptación | Resultado |
| --- | --- |
| Elegir varios archivos y confirmar un destino común | Verificado: selector múltiple, área/indicador únicos y nombres visibles. El destino se bloquea tras iniciar para que reintentar no envíe un archivo a otro indicador. |
| Evitar repeticiones accidentales dentro de la selección | Verificado por unidad/navegador: volver a elegir el mismo archivo mantiene una sola entrada y avisa. Se comparan nombre, tamaño, última modificación y tipo; no es deduplicación del contenido contra toda la biblioteca. |
| Validar antes de enviar y delimitar el grupo | Verificado: hasta 100 archivos y 100 MB válidos en total, con el límite existente de 10 MB por PDF. Archivos vacíos/tipo/tamaño incorrectos muestran un error por fila. Las selecciones que exceden el grupo no reemplazan las anteriores. El servidor conserva su validación independiente por petición. |
| Conservar resultados al fallar un archivo | Navegador: dos PDF válidos, uno vacío y uno dañado. El vacío no se envía; se guardan los dos válidos; el dañado recibe el error de la API. Reintentar pendientes solo repite ese archivo y el catálogo conserva exactamente dos PDF válidos, sin duplicarlos. |
| Evitar duplicados ante una respuesta perdida | Prueba de cola: el servidor simulado guarda antes de perder la respuesta; el reintento usa la misma clave, conserva tres documentos y no repite los ya confirmados. La API existente mantiene la idempotencia por clave. |
| Permitir detener y continuar | Prueba de cola: detener deja terminar el PDF en curso, conserva su éxito y deja el siguiente pendiente; continuar solo envía el siguiente. No se ofrece recuperación de la cola tras cerrar/recargar el navegador. |
| Detener errores que afectan al grupo | La cola se detiene ante sesión/permisos/conflicto, conexión o error de servidor, dejando pendientes sin enviar; comprobado el caso de permisos. Evita generar una petición rechazada por cada PDF. |
| Ofrecer el mismo recorrido en formularios | Navegador Colegio/CACE con edición de demo: Agregar PDF abre la ventana con área, indicador, colegio y ciclo seleccionados; carga de un tercer PDF, Listo y evidencia visible en el formulario. Formularios de Fundación/Admin reutilizan el mismo componente. |
| Mantener acciones y lectura accesibles | Escritorio y 320 píxeles: sin desborde horizontal del documento ni del diálogo. Footer permanece visible al crecer la lista; botones de 44 píxeles. Tab desde Subir vuelve a Área, Shift+Tab desde Área vuelve a Subir; Quitar todos devuelve foco a Seleccionar archivos. Escape cierra y devuelve foco a Subir documento. |

- [x] **98 pruebas JSON/unitarias aprobadas**, incluidas seis nuevas de selección, límites, secuencia, respuestas perdidas, detener/continuar y permisos. Lint y compilación TypeScript/Vite correctos. No se repite PostgreSQL por un cambio exclusivo de cliente sin contrato ni almacenamiento nuevos; la suite previa de 60 casos mantiene el alcance registrado en QA 49.
- [x] Prueba real de carga parcial y guardado desde la vista Colegio. Los tres PDF auxiliares quedan recuperables en Papelera al terminar; catálogo vuelve a sus cinco PDF originales de dos colegios. No se usan matrículas reales ni se precargan los nueve ejemplos de presentación.
- [x] Guía y guion del escritorio actualizados para seleccionar dos archivos juntos, revisar el resultado y usar Listo. Límites y continuación dentro de la misma ventana explicados. Guía de cuatro páginas renderizada y revisada; nueve PDF originales de presentación conservados.
- [x] Demo final en Plataforma / Documentos, sin filtros, selección, vista simulada o diálogo. Tamaño habitual restaurado. Sin errores de consola observados en el recorrido; no se publica en Hostinger.
- [ ] Observar con el equipo una carga representativa en su red y medir el comportamiento con grupos grandes antes de publicar. La prueba real de interfaz usó pocos archivos ficticios, no 100 matrículas completas ni una prueba de carga de producción. Completar validación humana y accesibilidad del plan original, que permanece en **12 de 14**.

La ficha aplica tarea, hallazgo, aceptación y comprobación del proceso adoptado, con inspección seleccionada de etiquetas/teclado/redistribución de WCAG y conservación de la autorización de la API. No equivale a certificación o conformidad completa. Evidencia: [registro de comprobaciones](qa/carga-multiple-20261201.json), copia local `demo-local/qa/Carga multiple.json` y captura `fni-carga-multiple.jpg`.

## 51. Botón visible de Papelera en Documentos

**UX-PAPELERA-20261201**, 1 de diciembre de 2026. El usuario no encontraba Papelera mediante el nombre enlazado del colegio. Se agrega acceso con icono y texto Papelera en la cabecera de Documentos, entre Actualizar lista y Subir documento. Con colegio filtrado abre directamente su papelera; con Todos los colegios ofrece una ventana para elegirlo. Se reutilizan rutas, permisos y recuperación existentes, sin cambios en API ni datos.

- [x] Navegador: Todos los colegios → Papelera → elegir CACE → Abrir papelera muestra sus seis documentos eliminados. No se restaura ni elimina ningún archivo durante la prueba.
- [x] Vista Administrador en consulta: filtrar CACE convierte el acceso en enlace directo a su Papelera y abre la pantalla correcta. Los controles de restauración conservan los permisos existentes del perfil.
- [x] Pantalla de 320 píxeles: página sin desborde horizontal (305/305), acceso de 44 píxeles de alto y ventana de selección sin desborde interno (271/271). Sin colegio seleccionado, Abrir papelera está deshabilitado. Escape cierra y devuelve foco al botón.
- [x] Lint y compilación TypeScript/Vite correctos; comparación de 16 archivos de datos/notas conservados, excluyendo la fecha operativa de almacenamiento. No se repiten suites de API por un cambio de navegación sin reglas nuevas.
- [x] Demo preparada y comprobada en menos de ocho minutos. Fin en Plataforma / Documentos sin filtros, selección, diálogo o vista simulada. Tamaño habitual restaurado y sin errores de consola observados.

Captura: `fni-boton-papelera.jpg`. Cambio local, sin publicación en Hostinger. Conserva el alcance y los pendientes del plan de Documentos (12 de 14); la revisión técnica no sustituye la validación con personas de Colegio/Fundación.

## 52. Diseño consistente entre Documentos, Permanentes y Papelera

**UX-DOCUMENTOS-CONSISTENCIA-20261201**, 1 de diciembre de 2026. Hallazgo del usuario: al entrar desde Documentos a Papelera/Permanentes cambiaban el orden y los recuadros. Se conserva el diseño de la lista central como referencia: título y acciones al inicio, navegación de vistas después, filtros en una franja uniforme y lista de PDF con el mismo componente de filas.

- [x] Se retira la cabecera adicional situada sobre el título. Todos los documentos pasa a ser botón de cabecera; el selector de colegio se integra en los filtros de Por ciclo, Permanentes y Papelera. Los controles institucionales no aparecen en Colegio.
- [x] Papelera reutiliza DocumentsPageHeader y DocumentRowLayout, con icono/nombre PDF destacados, contexto de ciclo, fecha de recuperación y Restaurar. Se retiran los paneles anidados; la explicación de recuperación queda en un desplegable compacto. No se agrega consulta/descarga de archivos eliminados.
- [x] Permanentes conserva categorías, versiones, nueva versión, selección y eliminación. Incorpora Actualizar lista en la cabecera y presenta sus contadores junto a Archivos. Filtros de cuatro campos se distribuyen igual que Por ciclo cuando existe selector institucional.
- [x] Navegador: búsqueda de un archivo de Papelera devuelve una fila; tipo Permanentes devuelve cero en el escenario preparado y Todos recupera las seis. Versiones muestra dos PDF al elegir Todas y uno al volver a Actuales. Cambio CACE/CCOC consulta el PDF del establecimiento correspondiente.
- [x] Por ciclo conserva un solo h1, colegio y ciclo correctos, y la carga múltiple se abre y cancela sin subir archivos. Vista Colegio/CACE accede a Permanentes/Papelera sin selector de otros colegios, sin Todos los documentos y sin carga de permanentes.
- [x] Las tres vistas a 320 píxeles: ancho del documento y desplazamiento de 305/305, sin desborde. Restaurar mantiene 44 píxeles de alto. Tamaño habitual restaurado. Capturas de escritorio revisadas, incluida la versión final de Permanentes.
- [x] Lint, TypeScript y compilación Vite correctos. Sin cambios de API, almacenamiento o permisos; no se repiten suites de API por esta reorganización visual. Los 16 archivos de datos/notas comprobados se conservan, excluyendo solo la fecha operativa del almacenamiento; auditoría/sesiones reflejan las consultas y cambios de vista.
- [x] Fin en Plataforma / Documentos, sin filtros, diálogo, selección ni vista simulada. Sin errores de consola observados. No se restauran, cargan ni eliminan documentos en este recorrido.

Capturas: `fni-papelera-diseno-unificado.jpg` y `fni-permanentes-diseno-unificado.jpg`. Se registra hallazgo, corrección y comprobación conforme al proceso adoptado; validación con personas, accesibilidad completa y publicación siguen pendientes. El plan original de Documentos permanece en 12 de 14.

## 53. Revisión transversal de flujos y política de contraseñas

**UX-FLUJOS-20261201**, 1 de diciembre de 2026. Solicitud: buscar otros recorridos que vuelvan al diseño anterior y recomendar una política de contraseña común. Se aplica el proceso adoptado de tarea, hallazgo, corrección y evidencia. Alcance local; no se publica en Hostinger ni se cambian claves existentes.

### Revisión de flujos

- [x] Accesos: tarjetas compartidas, filtros alineados y lista adaptable con Detalle del acceso desplegable. Filtro En pausa devuelve estado vacío y Todos recupera los registros; abrir el detalle presenta ingreso/salida/conexión/navegador sin cambiar de módulo.
- [x] Once selectores con nombre explícito igual a su etiqueta; se corrige la inclusión de opciones completas en el nombre accesible. La inspección no se presenta como una evaluación completa de lector de pantalla.
- [x] Navegación y cancelación conservan el foco principal sin el borde oscuro alrededor de toda la página. Tab muestra un contorno visible en controles (rgb(51, 65, 85), 2 px); no se retira el foco de los botones o enlaces.
- [x] 55 observaciones de navegador, incluidas 46 de pantalla con repeticiones por rol/tamaño. Plataforma, Colegio, Fundación y Administración; documentos, formularios/revisión, catálogo, usuarios, accesos, actividad y seguridad. Se documenta el alcance exacto en [la evidencia](qa/revision-flujos-20261201.json).
- [x] Central → elegir colegio en Papelera → Permanentes → Por ciclo; cambio CACE/CCOC conserva Permanentes. Colegio no muestra selector de otro establecimiento. Crear/editar usuario y carga múltiple se abren y cancelan sin guardar; detalle del catálogo vuelve a Indicadores.
- [x] Seis vistas a 320 px: Seguridad, Accesos, Usuarios, Documentos central, Permanentes y Papelera. Sin desborde horizontal en las observaciones. Menú móvil abre/cierra; se restaura el tamaño habitual. Sin errores de aplicación o consola observados en el recorrido.
- [x] Seguridad en vista Colegio y en Administrador con demo editable mantiene las credenciales desactivadas y explica cómo volver a la cuenta propia. La salida abre Seguridad real, sin la vista anterior. Se corrige el texto de solo lectura que contradecía la edición de PDF/formularios.

### Política de contraseñas

- [x] Comparada con las fuentes primarias vigentes de NIST SP 800-63B-4 y OWASP. Recomendación: mantener **15 a 128 caracteres**, una frase larga y única, espacios/números/símbolos permitidos, sin combinaciones obligatorias ni renovación periódica automática. [Criterio y límites](seguridad-privacidad.md#política-de-contraseñas-y-propuesta-de-mejora).
- [x] Ayuda compartida actualizada en Seguridad y creación/restablecimiento de Usuarios. Se conserva el contraste del borde del campo. La validación existente en navegador/servidor, las claves antiguas y las credenciales ficticias no cambian. Envío vacío muestra errores asociados y enfoca Contraseña actual.
- [x] **98 pruebas JSON/unitarias aprobadas**, incluidas las pruebas existentes de política/HTTP. Lint, TypeScript, compilación y revisión de espacios correctos. Tras la inspección solo se ordena JSX y se conserva el borde anterior: lint y compilación repetidos; sin nuevas reglas de contraseña/API. No se repite PostgreSQL; la última suite de 60 casos conserva el alcance registrado en QA 49.
- [x] Demo actualizada conservando los 19 archivos de datos/notas comprobados; se excluyen solo la fecha operativa de db, auditoría y sesiones que reflejan el uso. No se reinician ensayos ni se restauran/eliminan/suben PDF durante esta revisión. Versión final disponible para F5 en 127.0.0.1:4318.
- [ ] Acordar con Fundación el proceso para actualizar claves antiguas y recuperar acceso. Ampliar/verificar la lista de claves previsibles, proteger intentos repetidos y evaluar segundo factor para perfiles privilegiados en una tarea propia.
- [ ] Completar pruebas con personas, ayudas de asistencia, otras redes/dispositivos y combinaciones de datos; aprobación y publicación en Hostinger pendientes. Las vistas de perfil no equivalen a sesiones reales de cada persona ni a una auditoría integral de seguridad.

Capturas: `fni-accesos-consistentes.jpg`, `fni-seguridad-politica.jpg` y `fni-papelera-movil-revision.jpg`. Evidencia también en `demo-local/qa/Revision de flujos.json`. No se certifica ISO, NIST, WCAG o ASVS ni cumplimiento legal por este trabajo. El plan original de Documentos se mantiene en **12 de 14**.

## 54. Contraseña de 12 caracteres y preparación de entrega de servidor

**ENTREGA-FNI-20261201**, 1 de diciembre de 2026. El usuario aprueba mínimo 12 y solicita dejar lista la versión para cargar en Hostinger. Esta decisión sustituye la recomendación de mínimo 15 registrada en QA 53; no convierte el mínimo de 12, sin segundo factor activo, en conformidad con NIST. Alcance: preparación local del código, paquete y procedimiento; publicación y comprobación del VPS pendientes.

- [x] Regla única en navegador/servidor/CLI: mínimo 12, máximo 128 puntos de código Unicode, sin mezcla obligatoria de caracteres. Ayuda Mínimo 12 caracteres en Seguridad y Usuarios; el máximo se conserva en la validación. Se amplía la lista acotada de claves obvias para cubrir ejemplos de 12 a 14. No cambia la verificación de claves existentes, no se fuerza restablecimiento y no se habilita segundo factor.
- [x] Pruebas reales de API con claves ficticias de exactamente 12 caracteres: cambio propio conserva su sesión y cierra las demás; alta/restablecimiento administrativos funcionan en PostgreSQL. Once caracteres y ejemplos previsibles se rechazan sin alterar cuentas/sesiones. Espacios y Unicode se conservan. No se modifican claves de personas reales o de la demo principal.
- [x] **104 pruebas JSON/unitarias y 60 PostgreSQL: 164 aprobadas**. Incluyen seis ensayos del publicador con Docker/Git simulados; migraciones completas sobre PostgreSQL temporal real, detenido al terminar. Lint, TypeScript, compilación y revisión de espacios correctos.
- [x] Navegador: Seguridad muestra la ayuda nueva; enviar campos vacíos anuncia mínimo 12 y enfoca Contraseña actual. Crear usuario muestra la misma ayuda y Cancelar regresa a la lista. Sin errores de consola observados. Fin en cuenta real de Plataforma / Seguridad, sin vista simulada o diálogo. Captura `fni-password-minimo-12.jpg`.
- [x] Reinicio exclusivo de la demo identificada por PID, puerto 4318 y ruta de datos. Los 19 archivos de datos/notas comparados se conservan, salvo fecha operativa; auditoría/sesiones reflejan el uso. La demo ya usa la regla de 12 tanto en pantalla como en API.
- [x] Publicador específico para la entrega acumulada: revisión exacta, instalación existente, bloqueo de publicación simultánea, construcción antes de pausar, respaldo conjunto de PostgreSQL y volumen completo, lectura de ambos respaldos, migraciones sin semillas, recreación exclusiva de app y comprobación de disponibilidad.
- [x] Fallos ensayados: construcción no pausa la web; respaldo fallido intenta reabrir el contenedor anterior sin migrar; migración fallida no publica ni restaura automáticamente; nueva app sin disponibilidad queda detenida. El caso correcto exige respaldo antes de migración y no borra volúmenes. Ensayos simulados, no pruebas de Docker real.
- [x] Entrega local fijada en una revisión, paquete Git verificado y generador reproducible; acceso para enviar por SSH, comprobación previa separada de publicar e instrucciones de recuperación. Archivos bajo `entregas/`, excluidos de Git/Docker; revisión y SHA-256 en su manifiesto. No se envía el paquete ni se publica código en el repositorio público al prepararlo. Se comprueba que entorno real, datos persistidos de demo, respaldos e informes internos estén excluidos del código e historial empaquetados.
- [ ] Construir la imagen en Hostinger, respaldar, aplicar migraciones y comprobar HTTPS/permisos/PDF anteriores con la Fundación/TI. Docker no está instalado en este computador; la simulación del publicador y PostgreSQL real local no sustituyen ese paso.
- [ ] Completar validación con personas y ayudas de asistencia, copia externa y ensayo de restauración de producción. El plan original de Documentos conserva **12 de 14** puntos.

Guía: [Entrega para servidor](entrega-servidor-20261201.md). Evidencia: [comprobaciones de preparación](qa/entrega-servidor-20261201.json); la revisión exacta del paquete está en `entregas/<versión>/manifest.json`. No se declara certificación ISO ni conformidad completa de seguridad/accesibilidad por estas pruebas.

## 55. Aprobación de Belén y actualización mediante Git

1 de diciembre de 2026. El usuario confirma expresamente que Belén aprobó los cambios y solicita recibirlos por Git para ejecutar los comandos desde Hostinger. Se registra esa aprobación y se adopta como flujo principal `git pull --ff-only origin main` seguido del publicador con respaldo y migraciones. El paquete local queda como alternativa, sin necesidad de enviarlo.

- La integración conserva el cambio de nombres originales ya publicado en main. Las vistas y el manejo documental compartido de la entrega prevalecen sobre los formularios anteriores; las pruebas conservan los nombres con acentos, comillas y emoji tanto al recargar como al ver/descargar.
- La comprobación de CI cubre lint, compilación, JSON, migraciones/PostgreSQL y ahora construcción de la imagen final con disponibilidad, acceso a /login y módulo de contraseña de 12 caracteres dentro del contenedor. Revisar los resultados de la revisión exacta antes de integrar en main.
- En la instalación limpia de CI, el trabajo JSON genera también el cliente Prisma antes de arrancar las pruebas: sus módulos se importan al iniciar la API aunque se elija JSON. La generación usa una URL ficticia y no requiere conectar a PostgreSQL; no se cambian proveedores o permisos de la aplicación por ese ajuste.
- El comando específico de esta entrega está en [la guía de servidor](entrega-servidor-20261201.md#flujo-aprobado-git-y-terminal-de-hostinger). El publicador no ejecuta semillas y conserva la base, el volumen de PDF y la imagen anterior en respaldo.
- La aprobación institucional no equivale a haber ejecutado la actualización del VPS ni a completar pruebas con ayudas de asistencia. Publicación/comprobación de producción, copia externa y ensayo de restauración se registrarán cuando se realicen.

## 56. Recuperación de la cuenta desde la consola del servidor

**UX-RECUPERACION-20261201**, 1 de diciembre de 2026. Emanuel confirma que tampoco puede ingresar con la clave anterior y que FNI aún no dispone de remitente de correo. La solicitud manual de ayuda no resuelve el bloqueo del administrador de plataforma. Se prepara un restablecimiento reservado a la consola autorizada de Hostinger; no se modifica ninguna clave real durante este trabajo.

- [x] Comando que comprueba una cuenta activa existente, pide y confirma la clave con entrada oculta y aplica la política compartida de 12 a 128 caracteres. Conserva cuenta, nombre, roles, colegio y estado. Nunca crea o reactiva una cuenta. La clave viaja por entrada estándar, sin argumentos, entorno, archivos ni salida de registro.
- [x] Cambio de clave, cierre de sesiones de esa cuenta y evento técnico de auditoría en una transacción. Ensayo con fallo deliberado de auditoría verifica la reversión completa. No se cierran las sesiones de otras personas ni se necesita ingresar al portal.
- [x] Cuatro pruebas de la envoltura Bash y cuatro de recuperación real sobre PostgreSQL. Cubren claves inválidas/repetidas, longitud, Unicode/espacios, confirmación distinta, cuenta ausente/inactiva y fallo de operación sin falso éxito. **108 pruebas JSON/unitarias y 64 PostgreSQL: 172 aprobadas**. PostgreSQL temporal detenido. Lint, TypeScript y compilación correctos.
- [x] Se habilita el autocompletado estándar de usuario/contraseña en Login, retirando campos de solo lectura y exclusiones de gestores. En navegador se verifican atributos, apertura y cancelación de ayuda, aviso de gestión manual y retorno al panel con la clave ficticia existente. No se envía solicitud ni se cambia una clave mediante navegador; sin errores de consola observados. La comprobación de atributos no garantiza el comportamiento de cada gestor.
- [x] Demo recompilada y 19 archivos de datos/notas conservados en la comparación, excluyendo fecha operativa, auditoría y sesiones de uso. No se cargan, eliminan ni restauran PDF. Captura: fni-ayuda-acceso-manual.jpg. Evidencia: [recuperación por consola](qa/recuperacion-consola-20261201.json).
- [x] Se comparan con b669752 los campos de PostgreSQL y módulos requeridos. La recuperación usa un contenedor puntual de la imagen instalada con dos archivos de código recibidos por Git montados en solo lectura; no construye, migra, ejecuta semillas o detiene servicios. CI incluye comprobación de lectura de cuenta dentro de la imagen final Linux. La comprobación efectiva del VPS queda pendiente de ejecutar el comando.
- [ ] Emanuel ejecuta el comando en Hostinger, elige su propia clave e inicia sesión en la web publicada. La actualización visual de Login requiere publicar la aplicación con el procedimiento habitual.
- [ ] Configurar un remitente e implementar/probar enlaces de recuperación de un solo uso, con vencimiento y límites de intentos. No se habilitan aún recuperación automática por correo, SMS o segundo factor.

Guía: [recuperación de acceso](recuperacion-acceso.md). Se registra hallazgo, corrección, comprobación y pendientes conforme al proceso adoptado. El plan original de Documentos conserva **12 de 14**; no se declara certificación ISO, auditoría integral ni cumplimiento legal por estas comprobaciones.

## 57. Permanentes visibles y manual de uso actualizado

**UX-PERMANENTES-MANUAL-20261203**, 3 de diciembre de 2026. Emanuel traslada la dificultad de la revisión con la Fundación: cuesta encontrar la biblioteca de permanentes y no se entiende Usar documento permanente. Solicita incorporar esos ajustes y contar con un manual que cubra los cambios nuevos. El contenido de la conversación adjunta se utiliza como evidencia del problema, sin asumir compromisos de publicación o mensajes externos.

- [x] Revisión incorpora **Revisión de indicadores / Documentos permanentes**. La segunda pestaña reutiliza la biblioteca existente del colegio y la primera conserva ciclo, búsqueda, filtros e indicador. La biblioteca muestra todos los permanentes del colegio, no solo los usados en el ciclo de revisión.
- [x] Documentos central muestra **Todos / Del ciclo / Permanentes**. Se elimina el selector duplicado de tipo de los filtros avanzados; búsqueda/colegio/ciclo y categoría/versiones siguen combinables. Se aclara cómo incluir los PDF todavía no usados en ciclos. Las pestañas reflejan su estado y se desactivan durante operaciones de selección en curso.
- [x] **Adjuntar desde permanentes** reemplaza Usar documento permanente en el componente compartido de Colegio, Formulario y Revisión. La ayuda se asocia al botón; el selector explica qué se agrega, el colegio y la conservación de la biblioteca. Confirmación **Adjuntar al indicador**; mensaje de éxito y error coherentes. Se mantienen las exclusiones de versiones anteriores, archivos ya adjuntos y colegios ajenos.
- [x] Navegador local: pestaña central devuelve tres permanentes de dos colegios y Todos recupera seis PDF; Revisión abre la biblioteca de CACE y regresa con el contexto de indicadores. Se comprueban disponible, selección previa y estado vacío de adjuntos ya usados; se abre y cancela sin vincular. Escape devuelve el foco al botón. Biblioteca y regreso comprobados también desde las vistas de Fundación y Administrador; Colegio tiene el texto nuevo en Evaluación y su biblioteca de consulta sin selector de otros colegios ni carga de permanentes.
- [x] A 320 píxeles, la biblioteca desde Revisión no presenta desborde horizontal; ambas pestañas miden 44 píxeles de alto y conservan su etiqueta. Se restaura el tamaño habitual. Fin en cuenta propia de Plataforma, sin vista simulada ni diálogo. No se observan errores de consola en los recorridos.
- [x] **108 pruebas JSON/unitarias aprobadas**, lint y TypeScript/compilación correctos. No hay cambios de API, esquema, permisos o reglas de vinculación; no se repite PostgreSQL por esta corrección de interfaz/documentación. Las comprobaciones de navegador desde vistas simuladas no sustituyen cuentas reales de todos los perfiles ni una revisión integral de seguridad/accesibilidad.
- [x] Demo reconstruida con los 19 archivos de datos/notas conservados en la comparación, excluyendo únicamente fecha operativa, auditoría y sesiones de uso. No se cargan, eliminan, restauran ni adjuntan PDF en este recorrido; tampoco se modifican respuestas o cuentas.
- [x] Manual unificado actualizado en Markdown, PDF y HTML autónomo. **11 páginas, 10 capítulos**, índice con diez destinos internos, capturas locales y pasos de los cuatro perfiles. Se comprueban nombres contra la interfaz/código y se renderizan e inspeccionan todas las páginas. La corrección final de una indicación de previsualización se vuelve a renderizar y revisar en la página 6. Fuente JSON y generador sin acceso a la API conservados para próximas ediciones. Los manuales anteriores por perfil quedan identificados como históricos.
- [x] El PDF para compartir coincide por SHA-256 con `docs/manual-usuario.pdf`. El HTML incorpora las imágenes y no necesita servicios externos. La copia de entregables se excluye de Git/Docker; se declara binario únicamente el PDF actualizado para evitar alterar sus bytes con finales de línea en Windows.
- [ ] Fundación revisa si los nuevos nombres y el acceso resuelven la dificultad; aprobar la edición para distribución con la versión publicada. No se fija fecha de entrega ni se publica en Hostinger desde esta tarea.

Evidencia: [permanentes y manual](qa/permanentes-manual-20261203.json). Manual: [versión PDF](manual-usuario.pdf) y [versión web](manual-usuario.html). Se mantiene el registro de hallazgo, corrección y comprobación del proceso de calidad adoptado; no se declara certificación ISO ni cumplimiento legal por este trabajo. El plan original de Documentos permanece en **12 de 14**.

## 58. Cabecera de Documentos y regreso al origen

**UX-REGRESO-DOCUMENTOS-20261204**, 4 de diciembre de 2026. Emanuel observa demasiados botones en Permanentes y la ausencia de una vuelta clara al abrir documentos desde un colegio. Todos los documentos llevaba al catálogo central, sin representar el origen del recorrido.

- [x] Cabecera compartida con texto y acciones en columnas: Subir documento como acción principal y Actualizar lista como icono de 44 píxeles, con nombre accesible y ayuda nativa. Las vistas se distinguen mediante texto y subrayado, sin repetir botones rellenos. Papelera queda a la derecha como acceso secundario. Se aplica la misma estructura en la lista central, el colegio y la biblioteca de Revisión.
- [x] Enlace superior de regreso, separado de las acciones. Los accesos desde Colegios, catálogo de Documentos, Revisión, Formulario, Panel del ciclo, Mi colegio y Evaluación conservan el origen permitido. Se transmiten solo ruta y búsqueda; la vuelta valida destinos internos conocidos, sin usar direcciones externas o historial ciego. En una dirección abierta directamente se ofrece Colegios o Mi colegio según la pantalla y se conserva el ciclo disponible.
- [x] Los filtros de Colegios se representan en la dirección: ciclo, búsqueda, estado, completitud, bloqueantes, orden y tarjetas/tabla. El regreso no depende de volver a crear el estado local de los controles. Las pestañas documentales, el selector de colegio y los cambios de ciclo/indicador conservan el contexto de regreso en la navegación.
- [x] Navegador: Colegios filtrado por Casa Central y Pendiente, en tabla; Documentos, Permanentes, Papelera, Del ciclo, cambio a 2025 y recarga. Volver a Colegios recupera exactamente la dirección original, la búsqueda y la tabla del ciclo 2026. Catálogo filtrado por Permanentes, CACE, Resolución y 2026; entrar al colegio, abrir Papelera y regresar recupera todos los filtros.
- [x] Desde Revisión CACE con búsqueda capacidad, abrir Documentos y Permanentes, cambiar a CCOC y volver recupera la revisión original de CACE y su búsqueda. Se comprueba además el destino de vuelta al formulario y su apertura efectiva. Desde la vista Colegio, Documentos/Permanentes vuelve a Mi colegio y Documentos desde Evaluación vuelve a Evaluación. No se escriben respuestas, archivos o cuentas.
- [x] Ancho de 320 píxeles: página de 305 píxeles con espacio de barra de desplazamiento, sin desborde horizontal; enlaces de vistas de 46 píxeles. Regreso al formulario comprobado también en ese ancho y tamaño habitual restaurado. Fin en cuenta propia de Plataforma, lista central de Documentos sin filtros ni vista simulada. Sin errores de consola observados.
- [x] **108 pruebas JSON/unitarias aprobadas**, lint y TypeScript/compilación correctos. No cambian API, esquema ni permisos; no se repite PostgreSQL por este ajuste. Los 19 archivos de datos/notas de la demo comparados se conservan, excluyendo fecha operativa, auditoría y sesiones. No se carga, elimina, restaura o vincula ningún PDF en este recorrido.
- [x] Manual PDF/HTML/Markdown actualizado al 4 de diciembre con navegación y capturas vigentes. Se conservan 11 páginas y diez capítulos; se renderizan e inspeccionan todas las páginas y se validan los diez enlaces internos, imágenes integradas en HTML y coincidencia de la copia PDF. Fecha y carpeta de capturas pasan a configuración para próximas ediciones.
- [ ] Emanuel y Fundación revisan el nuevo recorrido. Publicación y comprobación del servidor, sesiones completas con personas y evaluación de accesibilidad permanecen pendientes.

Evidencia: [cabecera y regreso](qa/regreso-documentos-20261204.json). Captura de la pantalla señalada por el usuario: `docs/assets/manual-20261204/colegio-permanentes-regreso.jpg`. Este registro documenta hallazgo, corrección y comprobaciones; no acredita certificación ISO ni evaluación completa de accesibilidad/seguridad. El plan original conserva **12 de 14** puntos.

## 59. Alineación del selector de ciclo y Subir documento

**UX-ALINEACION-CICLO-20261204**, 4 de diciembre de 2026. La etiqueta Ciclo aumentaba la altura del grupo del selector y el centrado vertical dejaba el botón más arriba. Se alinean los controles por su borde inferior en la cabecera compartida.

- [x] Navegador, Documentos de Casa Central/2026: selector y botón con borde superior en 218 píxeles, inferior en 262 y altura de 44 píxeles. Captura: `docs/assets/manual-20261204/ciclo-boton-alineados.jpg`.
- [x] Pantalla de 320 píxeles: los controles se acomodan en filas sin desborde horizontal; página de 305 píxeles más la barra de desplazamiento. Se restaura el tamaño habitual. Sin errores de consola observados.
- [x] Lint y TypeScript/compilación aprobados; demo actualizada y 19 archivos de datos/notas conservados según la comparación existente. Ajuste de presentación; no se repiten las pruebas de API ni se modifican archivos cargados o respuestas.

Sin publicación en Hostinger. El ajuste no cambia nombres ni recorridos del manual del 4 de diciembre y mantiene los pendientes del plan original de Documentos.

## 60. Entrega de permanentes y manual a Fundación

**ENTREGA-PERMANENTES-20261209**, 9 de diciembre de 2026. Emanuel solicita publicar los ajustes revisados de documentos permanentes y entregar el manual por correo antes de implementar el nuevo flujo de carga y validación compartida. El correo lo enviará Emanuel.

- [x] Alcance revisado: pestaña de permanentes en Revisión, vistas documentales, Adjuntar desde permanentes, cabeceras y navegación de regreso. No hay cambios de API, esquema, permisos, respuestas ni cálculo de avance. El flujo nuevo comentado a partir de CAMV no se incluye.
- [x] `npm run check`: lint, TypeScript/compilación y **108 pruebas JSON/unitarias aprobadas**, sin fallos ni omitidas. Se utiliza GitHub Actions para comprobar además PostgreSQL y la imagen de producción antes de integrar; no se afirma una ejecución local de Docker.
- [x] Demo local recompilada con API relativa y funcionando. Comparación de los **19 archivos** de datos/notas conservados, según el criterio existente que excluye fecha operativa, auditoría y sesiones. No se carga, elimina, restaura o vincula ningún documento real.
- [x] Manual unificado del 9 de diciembre preparado para distribución: **11 páginas, 10 capítulos**. Índice PDF con diez destinos correctos, HTML con dos imágenes integradas y copia para compartir idéntica al PDF canónico. SHA-256: `5CCD4AA480FFD4D57BC3C31CA6ADC2F158E0BE041580B212705B10E7E35B8BCD`.
- [x] Todas las páginas renderizadas e inspeccionadas. La última corrección de portada se vuelve a renderizar; los PNG de las páginas 2 a 11 coinciden por hash con los ya inspeccionados y la nueva portada se revisa visualmente.
- [x] [Guía de entrega](entrega-permanentes-20261209.md) con alcance, comando de Hostinger y comprobaciones posteriores. El procedimiento usa el publicador con respaldos existente; no utiliza semillas ni reinicia datos.
- [ ] Ejecutar el comando en el VPS, registrar su resultado y comprobar permanentes, regreso y lectura de un PDF existente con la versión publicada.
- [ ] Emanuel envía a Fundación el PDF actualizado y atiende sus observaciones. No se registra un envío de correo desde esta tarea.

La preparación de esta entrega mantiene separados el código integrado, la publicación en el servidor y el envío del manual. No acredita certificación ISO ni cumplimiento legal. El nuevo flujo de carga y validación continúa pendiente de definición.
