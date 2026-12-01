# Revisión de usabilidad por perfiles

**Ficha:** UX-PERFILES-20261123 · **Fecha:** 23 de noviembre de 2026.

**Estado:** revisión técnica local completada y ampliada el 1 de diciembre de 2026. Demo actual en http://127.0.0.1:4318; publicación en Hostinger pendiente. La ficha y los resultados del 23 de noviembre se conservan como antecedentes. Validación con participantes y evaluación completa con ayudas de asistencia pendientes.

## Objetivo y referencias

Plataforma debe poder supervisar el sistema; Administración gestionar cuentas y accesos; Fundación revisar colegios y evidencias; Colegio completar su evaluación y trabajar con sus documentos. La tarea principal debe ser visible, las acciones comprensibles y los datos y permisos coherentes entre pantallas.

Se aplica el procedimiento de la [guía de contribución](guia-contribucion.md#criterios-de-desarrollo-adoptados): identificar la persona y su tarea, definir criterios observables, corregir, comprobar y registrar pendientes.

- [ISO 9241-210:2019](https://www.iso.org/standard/77520.html): principios públicos de diseño centrado en las personas y evaluación iterativa. La ficha oficial confirma esta edición en 2025. Esta revisión no utiliza un ejemplar completo del texto normativo ni declara conformidad o certificación ISO.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): AA como objetivo; comprobaciones seleccionadas de teclado, foco, etiquetas, mensajes, contraste y adaptación.
- [OWASP ASVS 5.0.0](https://asvs.owasp.org/): referencia del trabajo de seguridad existente. Se reutilizan las pruebas de permisos y documentos; no se realiza una auditoría completa ASVS.

## Criterios y resultados

| Criterio observable | Referencia de trabajo | Resultado de esta revisión |
| --- | --- | --- |
| La tarea principal aparece antes de información secundaria | ISO 9241-210, principios públicos | Ingreso móvil adelantado; configuración y exportación técnica separadas de los recorridos principales. |
| Se reutilizan patrones y se reduce información repetida | ISO 9241-210, proceso adoptado | Tarjetas compartidas, panel administrativo simplificado y gestión del ciclo centralizada. |
| Los campos tienen etiquetas persistentes asociadas | WCAG 3.3.2 y 4.1.2, comprobación parcial | Asociaciones corregidas, identificadores únicos por indicador y grupos Sí/No con nombre y estado. |
| Se puede abrir un indicador con teclado | WCAG 2.1.1 | Enlace real activado con Enter; regreso al catálogo conserva la pestaña Indicadores. |
| Las confirmaciones contienen el foco y permiten cancelar | WCAG 2.1.1, 2.4.3 y 2.4.7, comprobaciones seleccionadas | Cierre del ciclo, restablecimiento de catálogo y recuperación con Escape y retorno del foco. |
| Los avisos de error y resultado tienen semántica adecuada | WCAG 4.1.3, comprobación parcial | Veinte ubicaciones de avisos existentes anotadas; mensajes de validación y Solo lectura comprobados. |
| El contenido principal no desborda horizontalmente | WCAG 1.4.10, comprobación a 320 px | Sin desborde del documento en los recorridos registrados. Tablas con desplazamiento propio y acceso por teclado. |
| Las opciones seleccionadas no dependen solo del color | WCAG 1.4.1 y 4.1.2, comprobación parcial | Estado aria-pressed en respuestas y perfiles; texto Sí, No y No aplica. |
| Los colores de respuesta seleccionada tienen contraste suficiente | WCAG 1.4.3, subconjunto de colores | Frente a blanco: Sí 5,48:1; No 6,29:1; No aplica 5,02:1. Cálculo sobre la paleta definida, no auditoría de toda la interfaz. |
| Las acciones conservan colegio, ciclo y permisos | Pruebas funcionales y de autorización existentes | Navegación contextual comprobada; 65 pruebas JSON y 51 Prisma aprobadas. |

## Hallazgos y correcciones

| ID | Prioridad | Hallazgo | Corrección y evidencia |
| --- | --- | --- | --- |
| UX-01 | Alta | Etiquetas visibles sin asociación al campo, repetidas en formularios y revisión | Corregidas 31 ubicaciones de etiquetas; búsquedas, campos numéricos y preguntas con nombres accesibles. Revisión de 245 controles y Evaluación de 47 sin asociaciones faltantes en la inspección DOM. |
| UX-02 | Media | Resúmenes con distintas tarjetas, colores y jerarquías | Componente MetricCard compartido entre paneles y Colegios; valores y etiquetas uniformes, con dos columnas desde pantallas medianas. |
| UX-03 | Media | Administración repetía el editor de ciclos y el control documental | Resumen administrativo y accesos especializados; un solo acceso principal al panel del ciclo. Documentos abre la lista de archivos. |
| UX-04 | Media | Mezcla de Dashboard, feedback, Refrescar y acciones de actividad en inglés | Mi colegio, Panel del ciclo, Observaciones y Actualizar. Etiquetas de actividad centralizadas; verificado Ciclo cerrado en un evento histórico. |
| UX-05 | Alta | Indicadores del catálogo solo abrían con clic; filtros sin etiquetas | Enlaces reales, filtros etiquetados y resultados anunciados. Apertura y regreso con Enter; búsqueda sin resultados y recuperación de lista comprobadas. |
| UX-06 | Media | El catálogo anunciaba Listo sin comprobar la carga y no atendía errores de consulta | Estados de carga y error, reintento y protección frente a respuestas de búsquedas anteriores. La interrupción real de red no se provocó. |
| UX-07 | Alta | Cierre del ciclo y recarga base sin explicar su efecto antes de ejecutar | Confirmaciones con alcance, pendientes y consecuencias; Cancelar recibe el foco. En vista de consulta, confirmar muestra el bloqueo y conserva el diálogo. No se cerró ni restableció ningún ciclo o catálogo. |
| UX-08 | Media | Cambios de contraseña visibles como texto y bloque de restablecimiento sin selección | Campos protegidos y etiquetados; restablecimiento aparece al editar un usuario. Verificados perfiles seleccionados y campo de nueva contraseña, sin introducir ni cambiar credenciales. |
| UX-09 | Media | Colegio carecía de selector de ciclo y mostraba instrucciones de edición en ciclos cerrados | Selector y acceso Consultar evaluación; aviso Solo consulta y siguiente paso apropiado para el ciclo cerrado. Exportación JSON conservada en Opciones avanzadas. |
| UX-10 | Alta | En móvil, el ingreso quedaba detrás de un bloque informativo largo | Formulario primero; encabezado principal visible. A 320 px, su comienzo pasó de aproximadamente 1.588 a 375 px desde el inicio de la pantalla. Captura de ingreso móvil. |
| UX-11 | Alta | Recuperación se presentaba como una superposición sin comportamiento de diálogo | Diálogo nativo etiquetado, foco inicial en Detalle opcional, recorrido contenido y retorno a ¿Olvidaste tu contraseña? con Escape. No se envió una solicitud. |
| UX-12 | Media | Espacios vacíos grandes, foco irregular y acciones pequeñas | Mensajes compactos, foco común, ayudas más legibles, tablas enfocables y acciones principales/preguntas de 44 px. Se conserva desplazamiento interno de tablas; no se declara que todos los enlaces midan 44 px. |

Los cambios de estilo y semántica no reasignan roles ni modifican los contratos de API o los datos documentales. Las confirmaciones añaden un paso previo a operaciones existentes; no amplían sus permisos.

## Cobertura de pantallas

Se revisaron las 18 rutas del portal. Las pestañas, filtros, estados de ciclo y distintos perfiles generan recorridos adicionales; no son 18 páginas independientes por cada rol. Se utiliza la cuenta local de Plataforma y Ver otro perfil en modo consulta para Fundación, Administración y Colegio.

| Pantalla | Recorrido efectuado |
| --- | --- |
| Ingreso | Escritorio y móvil; validación, recuperación, cancelación y nuevo inicio de sesión. |
| Mi panel de Plataforma | Escritorio y móvil; menú y selector de vistas; regreso al perfil propio. |
| Panel administrativo | Perfil Administrador, escritorio y móvil; resumen y acceso único al ciclo. |
| Usuarios | Plataforma y Administrador; escritorio y móvil; selección de usuario y controles de perfiles/contraseña. |
| Accesos | Plataforma y Administrador en escritorio; Administrador en móvil; filtros y tabla. |
| Actividad | Plataforma y Administrador en escritorio; Administrador en móvil; filtros, solicitudes y eventos. |
| Seguridad | Plataforma y Colegio; escritorio y móvil; etiquetas y validación sin introducir contraseñas. |
| Panel del ciclo | Fundación, escritorio y móvil; configuración, confirmación de cierre y cancelación. |
| Colegios | Fundación, escritorio y móvil; filtros y acceso al detalle. |
| Documentos central | Fundación, escritorio y móvil; filtros y nombres/acciones. |
| Formulario de colegio | Fundación, escritorio y móvil; preguntas, referencia, comentario y evidencias. |
| Revisión de colegio | Fundación, escritorio y móvil; filtros y controles por indicador, sin identificadores duplicados. |
| Documentos del colegio desde Fundación | Por ciclo, Permanentes y Papelera; escritorio y móvil. |
| Catálogo | Áreas e Indicadores; Fundación, Administración y Plataforma en recorridos complementarios; escritorio y móvil. |
| Detalle de indicador | Fundación en consulta y Administración con campos de edición; apertura y regreso con teclado. |
| Mi colegio | Colegio; ciclo abierto y cerrado; escritorio y móvil. |
| Evaluación | Colegio, escritorio y móvil; preguntas, grupos y controles documentales. |
| Documentos del colegio | Colegio; Por ciclo, Permanentes y Papelera, escritorio y móvil. |

## Evidencia y validación

- [x] Compilación y lint completos aprobados; revisión de espacios sin errores.
- [x] **116 pruebas aprobadas:** 65 JSON y 51 Prisma. PostgreSQL temporal detenido al terminar. Los últimos ajustes de texto, foco y estructura de acceso no modifican el backend ya probado.
- [x] Registro inicial de 26 recorridos y 17 rutas autenticadas; registro posterior incremental de 66 recorridos y 18 rutas, incluido Ingreso.
- [x] El indicador DOM de controles sin etiqueta asociada/aria/title pasó de 263 apariciones a cero en los recorridos posteriores. Cuenta repeticiones de un campo entre perfiles y pantallas; no equivale a 263 campos distintos ni al cálculo completo de nombres accesibles del navegador.
- [x] Ningún desborde del documento ni identificador duplicado en los registros. Escritorio de 1280 px y móvil de 320 px, además de la vista habitual.
- [x] Diálogos comprobados con teclado, cancelación y foco; errores de escritura de consulta visibles. No se enviaron solicitudes de recuperación, cambiaron contraseñas ni modificaron archivos o ciclos durante la inspección.
- [x] Cuenta terminada en Plataforma, sin vista simulada ni diálogos abiertos; sin errores de consola registrados al cerrar el recorrido.

Mediciones y huella del índice compilado: [registro estructurado](qa/revision-perfiles-20261123.json). No contiene contraseñas, cookies ni contenido de PDF. Las capturas están guardadas en el directorio de visualizaciones de esta sesión:

- fni-revision-perfiles-administrador.jpg: panel administrativo simplificado.
- fni-revision-perfiles-fundacion.jpg: resumen y prioridades del ciclo.
- fni-revision-perfiles-colegio.jpg: panel de Colegio y sus acciones.
- fni-revision-catalogo.jpg: catálogo con filtros y tarjetas compartidas.
- fni-revision-acceso-movil.jpg: formulario de ingreso en la primera pantalla.

La primera captura de Colegio quedó en un cuadro de transición y fue reemplazada por la captura con contenido. Un regreso por clic durante un cambio de tamaño no activó la acción; se inspeccionó el estado y se completó con teclado. No se afirma un fallo reproducido manualmente del botón. Durante la compilación se corrigieron una marca de codificación trasladada entre imports y avisos del linter; los controles finales están aprobados.

Después del recorrido se reforzó por inspección CSS la prioridad del selector de foco frente a estilos locales. Se recompiló y ejecutó lint; no se repitió el recorrido completo por ese refuerzo. No cambia las etiquetas, los destinos ni la geometría registrada.

## Ampliación: consistencia de recorridos, 1 de diciembre de 2026

Ficha **UX-FLUJOS-20261201**, [QA 53](qa-manual-checklist.md#53-revisión-transversal-de-flujos-y-política-de-contraseñas). La persona necesita mantener el mismo lenguaje visual al navegar, sin volver a una pantalla antigua. Se revisan las rutas principales desde Plataforma y vistas de Colegio, Fundación y Administración.

- Accesos reutiliza MetricCard y presenta sesiones en una lista adaptable. Los detalles de conexión se abren por acceso, sin una tabla de ocho columnas que requiera desplazarse horizontalmente.
- Once filtros de Documentos, Por ciclo, Permanentes, Papelera y detalle de catálogo reciben un nombre accesible explícito igual a su etiqueta visible. Antes el nombre podía incluir todas las opciones del selector.
- El foco de navegación conserva el destino principal, sin dibujar un segundo borde alrededor de toda la página. Los controles mantienen el foco de teclado visible.
- Seguridad aclara que las contraseñas se cambian desde la cuenta propia. No describe la demo completa como solo lectura cuando está permitida la edición de formularios/PDF; los cambios de credenciales continúan bloqueados en cualquier vista de otro perfil.
- La ayuda de contraseña se comparte entre Seguridad y Usuarios. La recomendación y los límites pendientes se registran en [Seguridad y privacidad](seguridad-privacidad.md#política-de-contraseñas-y-propuesta-de-mejora).

Evidencia: [revisión estructurada](qa/revision-flujos-20261201.json), 55 observaciones de navegador, incluidas 46 observaciones de pantalla (hay repeticiones por perfil, tamaño o comprobación final). No se presenta esa cifra como 46 pantallas distintas. Se recorren los cuatro perfiles, formularios/revisión, documentos, catálogo, usuarios, accesos, actividad y seguridad. Incluye cancelar creación/edición de usuario y carga múltiple, cambio de colegio conservando Permanentes, regreso a la pestaña del catálogo, menú móvil y retorno a Seguridad de la cuenta real.

En las pantallas registradas no se observan errores de aplicación, desborde horizontal del documento ni errores de consola. Se comprueban seis vistas a 320 píxeles. La inspección se hace mediante vistas de perfil, no iniciando sesión con cada cuenta institucional; no sustituye las pruebas de autorización de API ni la evaluación con personas. No se modifica ninguna contraseña, cuenta, formulario o PDF desde el navegador.

Capturas: `fni-accesos-consistentes.jpg`, `fni-seguridad-politica.jpg` y `fni-papelera-movil-revision.jpg`. Se conserva el contraste del borde de los campos de contraseña. Tras la revisión solo se ordena el código de Accesos y se conserva ese borde; compilación/lint y comprobación visual final se registran en QA 53.

## Pendientes del proceso

- [ ] Observar tareas con personas de Colegio, Fundación y Administración, incluido uso móvil; registrar dudas y volver a probar correcciones. La revisión técnica no cuenta como sesión de participante.
- [ ] Evaluar con lector de pantalla y ayudas de asistencia; ampliar comprobaciones de zoom, contraste de toda la interfaz y otros dispositivos. No se declara conformidad completa WCAG AA.
- [ ] Provocar y verificar los errores de red y las operaciones reales de edición/carga/recuperación en un entorno de aceptación aislado. Las pruebas de API cubren operaciones, pero no sustituyen toda la interacción humana.
- [ ] Publicar la versión acumulada en Hostinger, aplicar migraciones pendientes de etapas anteriores y comprobar producción.

El punto 13 del plan de Documentos continúa en curso y el avance general se mantiene en **12 de 14 puntos**. Esta revisión amplía la aplicación práctica del proceso de calidad a todos los perfiles.
