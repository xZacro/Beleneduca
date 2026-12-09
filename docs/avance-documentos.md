# Avance de las mejoras de Documentos

Estado de la version de trabajo. Una casilla marcada significa implementacion y comprobaciones del alcance indicado, con la evidencia en [QA manual](qa-manual-checklist.md). La publicacion en Hostinger se marca por separado.

## Ultimo avance

4 de diciembre de 2026: simplificada la cabecera de Documentos: Subir documento es la acción principal, Actualizar lista usa un icono con nombre accesible y las vistas son pestañas subrayadas. Papelera queda como acceso secundario a la derecha; se retira Todos los documentos de la cabecera del colegio. Un enlace superior vuelve a Colegios, Documentos, Revisión, Formulario o Mi colegio/Evaluación según el origen. Se conservan los filtros de las listas y el origen al cambiar de pestaña, colegio o ciclo, incluso tras F5; para una dirección abierta directamente hay un destino interno de regreso. Manual y capturas actualizados a la edición del 4 de diciembre. Lint, compilación, 108 pruebas y recorridos locales de regreso comprobados; datos de demo conservados. Evidencia en QA 58. No se publica en Hostinger en esta tarea; se mantienen **12 de 14** puntos originales.

3 de diciembre de 2026: incorporada la pestaña **Documentos permanentes** en Revisión, con regreso a indicadores que conserva colegio, ciclo y filtros. Documentos central agrega **Todos, Del ciclo y Permanentes**, sin repetir el selector de tipo en los filtros avanzados. **Usar documento permanente** se llama ahora **Adjuntar desde permanentes**, con ayuda junto al botón y confirmación **Adjuntar al indicador**. Se conserva la biblioteca y la misma vinculación por colegio. Manual general actualizado en PDF y HTML: once páginas con recorridos de los cuatro perfiles, carga múltiple, biblioteca/versiones, adjuntos, eliminación/papelera, evaluación/revisión y seguridad. Compilación, lint y 108 pruebas JSON/unitarias aprobados; recorrido de perfiles, regreso de filtros y ancho de 320 píxeles en QA 57. Demo actualizada con los 19 archivos de datos/notas conservados. Cambios locales, sin publicación del VPS en esta tarea; el plan original sigue en **12 de 14**.

1 de diciembre de 2026: diseño de Por ciclo, Permanentes y Papelera unificado con la lista central. Cabecera y acciones primero, selector de colegio dentro de los filtros, filas PDF compartidas y Papelera sin paneles anidados. Comprobados búsqueda, versiones, cambio de colegio, alcance de Colegio y móvil; QA 52. Sin modificaciones de datos ni publicación; avance original 12 de 14.

1 de diciembre de 2026: carga múltiple del ciclo disponible desde Documentos y desde los formularios de todos los perfiles con permiso. Selección previa, resultado por PDF, reintento de pendientes y detener/continuar dentro de la misma ventana. Hasta 100 archivos, 10 MB por PDF y 100 MB por grupo. Verificados carga parcial, ausencia de duplicados y uso desde Colegio; **98 pruebas JSON/unitarias aprobadas**, evidencia en QA 50. Guía de presentación actualizada; sin publicación ni cambio de los **12 de 14** puntos originales.

1 de diciembre de 2026: disponible edición opcional de formularios y PDF desde Ver otro perfil únicamente en la demo local del dueño. Opción explícita, aviso visible y permisos del perfil/colegio conservados; auditoría a nombre del actor real. Producción y cambios de cuentas/contraseñas excluidos. **152 pruebas aprobadas** y carga/eliminación/restauración comprobadas en navegador; detalle en QA 49. Guía de presentación actualizada. Se mantienen **12 de 14** puntos y la publicación pendiente.

Vista central de Documentos implementada y comprobada el 23 de noviembre de 2026. **12 de 14 puntos completados**. Evidencia y limites en la seccion 27 de [QA manual](qa-manual-checklist.md#27-vista-central-de-documentos-entre-colegios-y-ciclos).

Ajustes visuales completados: los botones se adaptan al ancho del panel y conservan sus etiquetas y altura minima. Respuestas y Referencia ahora se apilan en una columna mas amplia junto a Revision; en movil se apilan todas las secciones. Evidencia en [QA 19](qa-manual-checklist.md#19-ajuste-visual-acciones-de-revision) y [QA 20](qa-manual-checklist.md#20-ajuste-visual-espacio-de-los-recuadros-de-revision).

Acceso Documentos incorporado al menu FNI de Fundacion, Administracion y Plataforma, con seleccion de colegio y ciclo. Los accesos Documentos y Revision del panel usan la misma alineacion y altura. Alcance de esta entrada en QA 22; la vista central con todos los PDF y filtros conjuntos continua pendiente.

Corregido el fallo al abrir Revision desde una pestana anterior a una reconstruccion local. Se conservan los recursos compilados anteriores y se incorpora una pantalla de recuperacion con recarga explicita si una vista no puede abrirse. Verificacion en QA 23.

La vista Por ciclo de Colegio y Fundacion se organiza ahora por PDF: nombre destacado, indicador como contexto y Descargar/Eliminar visibles. Se retiran los dos accesos generales al formulario/revision; el enlace del indicador abre su contexto correcto. Se mantienen seleccion multiple, filtros y No aplica. Evidencia en QA 24. La vista conjunta entre varios colegios sigue pendiente.

Disponible Subir documento desde Por ciclo, con ventana para elegir area, indicador y PDF del colegio/ciclo actual. Fundacion y Plataforma pueden cambiar de colegio desde las tres pestanas, sin volver al menu. Se comprobaron cargas reales, archivos previos, aislamiento por colegio, validaciones y bloqueos de edicion; evidencia en QA 25.

Diseno unificado entre Por ciclo y Permanentes: cabecera y filas compartidas, nombre del PDF destacado, Descargar/Eliminar visibles y carga mediante ventana. Permanentes incorpora busqueda, filtro de categoria y selector de versiones actuales, anteriores o todas. Se mantienen nuevas versiones, seleccion multiple, papelera y proteccion de evidencias cerradas; evidencia en QA 26. El avance general sigue en 11 de 14 puntos, sin publicacion.

Completado el punto 12: Documentos abre ahora una lista conjunta con busqueda, colegio, ciclo de uso, tipo, categoria permanente y versiones. Un permanente aparece una vez con sus usos desplegables. Incluye paginas de 25 archivos, carga contextual, descarga de tipos/colegios combinados y eliminacion conjunta validada antes de aplicar cambios. La evidencia retirada de biblioteca que sigue en un ciclo cerrado se puede consultar. Aprobadas 57 pruebas JSON y 43 Prisma, **100 en total**, con una correccion adicional de sesiones locales concurrentes; detalle en QA 27.

Punto 13 en curso: corregida la navegacion oculta del menu movil, cierre con Escape y foco contenido; incorporado Saltar al contenido principal, etiquetas de menu mas legibles, objetivos de seleccion mas amplios y ayudas/errores asociados al campo PDF. Cancelar una confirmacion sin errores conserva la seleccion y devuelve el foco. Comprobaciones tecnicas en QA 28 y [pauta para usuarios](validacion-uso-documentos.md) preparada. Faltan las sesiones con Colegio/Fundacion y la evaluacion con ayudas de asistencia; se mantienen 12 de 14 puntos completos.

Primer comentario de uso recibido desde Plataforma: la vista se siente comoda. Incorporado un icono PDF discreto junto al nombre, con metadatos alineados y comprobacion en escritorio y movil; evidencia en QA 29. La primera tarea de apertura sigue pendiente de confirmacion en la pauta.

Propuesta de iconos de contorno incorporada al menu, con etiquetas completas, color uniforme y carpeta para Documentos. Comprobada en escritorio, movil y recorrido de teclado; disponible localmente para que el usuario la pruebe. Evidencia en QA 30, sin cambio del avance general.

Logo integrado en la cabecera tras la revision visual del usuario: retirados tarjeta y sombra, ajustadas proporciones y separacion con el nombre de la plataforma. Comprobado en escritorio y anchos de 320 y 640 pixeles; evidencia en QA 31. Disponible localmente, sin publicacion ni cambio del avance general.

La prueba de descargas detecta poca presencia de Descargar seleccionados. Incorporados icono y fondo oscuro al seleccionar archivos, con comprobacion de uno, dos, cancelacion y ancho movil; evidencia en QA 32. Pendiente la nueva observacion del participante, sin cambio del avance general.

Barra de seleccion diferenciada de las filas mediante fondo suave, borde, sombra y contador completo destacado. La barra fija se ajusta a la altura real de la cabecera; mantiene acciones apiladas sin fijarse en anchos reducidos. Comprobaciones de seleccion, cancelacion y adaptacion en QA 33. Disponible localmente para que el participante la vuelva a probar; avance sin cambios.

Alineados Documentos y Revision tambien en la pagina Colegios: ambos accesos centrados, con la misma altura y estilos compartidos en tarjetas y tabla. Comprobado Casa Central y ancho movil; evidencia en QA 34. Se conserva el avance general.

Incorporados los logos oficiales de los 12 colegios a las tarjetas y el de Fundacion a Casa Central. Imagenes guardadas localmente, marcos uniformes de 56 pixeles y proporciones conservadas; en movil el nombre ocupa el ancho disponible debajo del logo. Fuentes e integridad en school-logo-sources.json y comprobaciones en QA 35. Disponible localmente para revision, sin publicacion ni cambio del avance general.

Disponible Ver otro perfil para Administracion de plataforma, tambien en Mi panel: vistas de Fundacion, Administrador y Colegio con seleccion de establecimiento, aviso de solo lectura, cambio de vista y regreso al perfil real. Servidor y cliente bloquean escrituras y conservan la identidad y la auditoria del actor. Aprobadas 65 pruebas JSON y 51 Prisma, **116 en total**, mas recorrido de los tres perfiles y cambio de colegio en navegador; evidencia en QA 36. Servicio local actualizado con los seis adjuntos de CACE/2026 conservados. Sin publicacion; no sustituye los recorridos con usuarios reales del punto 13.

Simplificado el panel del ciclo tras detectar repeticion con Colegios: retirado Avance por colegio, conservado el resumen global y limitada la lista de atencion a cinco prioridades con logos y acceso al detalle. Avisos vacios compactos y configuracion del ciclo desplegable al final. Comprobados los accesos CACE/2026, las trece tarjetas de Colegios, apertura y cancelacion del editor, consolidado cerrado y adaptacion a escritorio y movil; evidencia en QA 37. Disponible localmente, sin publicacion ni cambio del avance general.

Revision transversal de calidad realizada sobre las 18 rutas: Plataforma, Administracion, Fundacion, Colegio e Ingreso. Corregidas etiquetas, tarjetas, repeticiones, lenguaje, teclado del catalogo, confirmaciones e ingreso movil; 66 registros posteriores y 116 pruebas de API aprobadas. Ficha, criterios ISO/WCAG aplicados y limites en [Revision de usabilidad por perfiles](revision-usabilidad-perfiles.md) y QA 38. La cuenta queda en Plataforma y los cambios siguen locales. Las sesiones con participantes y la evaluacion completa de accesibilidad permanecen pendientes; avance general 12 de 14.

- Un mismo PDF vigente de la biblioteca puede vincularse a distintos indicadores documentales del colegio y a varios ciclos editables. La categoria organiza la biblioteca; ya no limita los indicadores donde puede usarse. Cada uso conserva su version y no duplica los bytes del archivo.
- Selector compartido en Evaluacion, Formulario y Revision, con busqueda por nombre o categoria, filtro, consulta del PDF antes de vincular, actualizacion de lista y confirmacion. Excluye documentos ajenos, versiones anteriores y PDF ya vinculados a ese indicador.
- Aprobadas 49 pruebas JSON y 36 Prisma: **85 en total**. Se mantienen las reglas de No aplica, envio escolar, ciclos cerrados, desvinculacion y eliminacion con usos historicos. PostgreSQL temporal detenido al finalizar; compilacion y lint aprobados.
- Comprobados Colegio y Fundacion en navegador, vinculacion entre areas, busqueda sin tildes, filtros, consulta del PDF, exclusiones, teclado y vista movil. Una interrupcion local de conexion muestra un mensaje claro y permite recuperar la lista sin recargar la pagina.
- Persisten pendientes la evaluacion completa de accesibilidad, otros errores de conexion de los dialogos y las sesiones con usuarios. No publicado en Hostinger: esta ampliacion no agrega migraciones, pero la version acumulada requiere aplicar todas las pendientes antes de iniciar la nueva API.
- El siguiente punto es completar accesibilidad y recorridos con usuarios de Colegio y Fundacion. La publicacion en Hostinger y las migraciones acumuladas siguen pendientes. Mantener los cambios locales existentes y continuar sin rehacer las etapas verificadas.

## Lista de puntos

- [x] Conservar el nombre original al subir y descargar PDF.
- [x] Base de documentos permanentes por colegio, con versiones y consulta por ciclo.
- [x] Admitir varios PDF por indicador, combinando permanentes y documentos del ciclo.
- [x] Unificar acciones y confirmaciones en Evaluacion, Documentos, Formulario y Revision.
- [x] Simplificar las filas con nombre enlazado, descarga directa y menu de tres puntos.
- [x] Seleccionar varios documentos y descargar uno como PDF o varios en un paquete.
- [x] Eliminar varios PDF del ciclo o desvincular permanentes, respetando permisos y ciclos cerrados.
- [x] Eliminar permanentes desde la biblioteca, mostrando sus usos y conservando evidencias historicas. API y revision de interfaz verificadas con el alcance de QA 16.
- [x] Papelera y recuperacion real de PDF del ciclo y permanentes, con plazo, permisos y proteccion de ciclos cerrados. Alcance verificado en QA 17.
- [x] Estado documental No aplica con motivo, diferenciado de falta de carga y visible entre pantallas. Alcance verificado en QA 18.
- [x] Ampliar la vinculacion de permanentes a otros indicadores del mismo colegio. Alcance verificado en QA 21.
- [x] Vista central de Documentos con filtros entre colegios, ciclos, tipo, categoria y versiones; seleccion multiple, carga y acciones conjuntas. Alcance verificado en QA 27.
- [ ] Completar accesibilidad y revision de tareas con usuarios de Colegio y Fundacion. Base tecnica revisada en QA 28 y pauta preparada; sesiones reales y evaluacion con ayudas de asistencia pendientes.
- [ ] Publicar los cambios en Hostinger, aplicar migraciones y comprobar produccion.

Las pruebas tecnicas aprobadas no equivalen a una certificacion ISO ni a una evaluacion completa de WCAG. Los pendientes y limites de cada etapa quedan en el registro de QA.

La mejora transversal de [Seguridad y privacidad](seguridad-privacidad.md), registrada en QA 39, refuerza el acceso de todos los perfiles y agrega orientacion para cuidar los PDF. No modifica los estados del plan original: siguen pendientes la validacion con usuarios y la publicacion.

Preparacion de la demostracion local completada el 30 de noviembre de 2026: acceso de doble clic, copia separada con PDF ficticios, guia y pauta de observaciones, ensayo tecnico de operaciones y procedimiento de publicacion posterior a la aprobacion. Detalle en [Preparacion de la demostracion](preparacion-demo-local.md) y QA 42. Se mantienen 12 de 14 puntos completos; no se ha publicado en Hostinger ni se registra aprobacion de la Fundacion.

Mejora transversal de [Actividad y seguridad](actividad-seguridad.md), 30 de noviembre de 2026: seguimiento de cambios de cuentas Colegio, historial de acceso/eliminación de PDF, señales para revisión humana y auditoría general de Plataforma. Recuperaciones de acceso en Accesos; registro previo obligatorio para entregar o eliminar documentos y copia local con verificación de integridad. **142 pruebas aprobadas**, respaldo comprobado en copia aislada y recorrido de escritorio/móvil registrado en QA 46. Demo actualizada conservando ensayos. Copia externa, conservación, revisión con TI/usuarios y publicación pendientes; el plan original permanece en **12 de 14**.

Iteración de claridad en QA 47: Actividad de colegios sin evaluación ni enlace a formulario, auditoría explicada en lenguaje comprensible, códigos en un detalle secundario y archivos no disponibles separados de los bloqueos por permisos, también para registros anteriores. Señales con consulta exacta de sus registros de origen. **144 pruebas aprobadas**, recorrido positivo con datos ficticios en copia aislada y revisión de alineación/móvil. Demo principal actualizada y ensayos conservados; plan original **12 de 14**, sin publicación.

Entrega preparada el 1 de diciembre de 2026, QA 54: mínimo de contraseña aprobado de 12 caracteres, versión local comprobada con **164 pruebas** y paquete para la instalación existente de Hostinger, con respaldo/migraciones y comprobación previa separada de publicar. [Guía de entrega](entrega-servidor-20261201.md). Aún no se ha enviado ni aplicado en el VPS; validación con personas y publicación siguen pendientes, **12 de 14**.

El usuario confirma posteriormente que Belén aprobó los cambios y elige la actualización mediante Git y terminal. Se registra la aprobación y se prepara `main` para ese flujo; no requiere transferir el paquete. La publicación y comprobación con datos reales siguen pendientes de ejecutar el comando en Hostinger.

Entrega de permanentes y manual del 9 de diciembre de 2026: se preparan las pestañas de permanentes, el nombre Adjuntar desde permanentes y la navegación de regreso ya revisadas, con **108 pruebas locales aprobadas** y manual unificado de **11 páginas** listo para enviar por correo. [Alcance y publicación](entrega-permanentes-20261209.md), QA 60. El nuevo flujo compartido de carga/validación del caso CAMV no forma parte de esta entrega. Ejecución en Hostinger y envío del manual permanecen como pasos posteriores comprobables.
