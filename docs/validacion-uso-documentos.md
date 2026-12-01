# Prueba de uso de Documentos

Esta pauta permite comprobar que una persona de Colegio y otra de Fundación pueden trabajar con los documentos sin recibir instrucciones durante cada tarea. Las comprobaciones técnicas están registradas en QA; esta sesión recoge la experiencia de quienes usarán la plataforma.

**Estado:** recorrido por chat iniciado con el perfil de Administrador de plataforma. El participante comenta que la vista se siente cómoda y propone identificar cada PDF con un icono. La apertura del archivo objetivo aún no está confirmada. Las sesiones de Colegio y Fundación siguen pendientes.

## Preparación

- Usar una copia de prueba con PDF ficticios, dos colegios, un ciclo abierto y otro cerrado. Incluir un documento eliminado que pueda restaurarse y un permanente vinculado a más de un indicador.
- Cada participante utiliza una cuenta de su perfil. La persona que observa no realiza los pasos ni anticipa dónde están los botones.
- Reservar aproximadamente 20 minutos por participante. Registrar el dispositivo utilizado y si usa teclado, mouse, pantalla táctil o alguna ayuda de accesibilidad.
- Si una tarea no se encuentra o no se entiende, anotar lo ocurrido antes de ayudar. La dificultad corresponde al diseño o las instrucciones, no se considera un error de la persona.

## Tareas

| Tarea que se entrega a la persona | Perfil | Resultado esperado |
| --- | --- | --- |
| Encuentra el convenio PIE del colegio indicado y ábrelo para revisarlo. | Ambos | Identifica el colegio correcto y abre el PDF desde su nombre. Fundación puede filtrar la lista central; Colegio ve sus propios documentos. |
| Descarga ese PDF. Después descarga dos archivos juntos. | Ambos | Usa la descarga directa para uno y la selección para varios. Reconoce los archivos descargados sin necesitar conocer el formato del paquete. |
| Agrega varios PDF juntos al indicador indicado del ciclo abierto, conservando los archivos que ya tiene. | Ambos | Selecciona el contexto una sola vez, revisa la lista, inicia la carga, identifica el resultado por archivo y reconoce que los nombres se conservan. Colegio respeta su estado de envío. |
| Guarda un documento permanente y úsalo en dos indicadores. | Fundación | Lo carga una vez en la biblioteca, lo vincula desde los indicadores y puede identificar sus usos sin duplicar la carga. |
| Explica qué ocurre si se elimina ese permanente. Revisa la confirmación y cancela. | Fundación | Distingue la biblioteca, los usos que se retiran de ciclos abiertos y las evidencias que se conservan en ciclos cerrados. Cancelar mantiene los archivos. |
| Elimina un PDF ficticio del ciclo abierto y recupéralo. | Ambos, con permisos de edición | Encuentra Papelera, reconoce el plazo y restaura el archivo al indicador correcto. |
| Encuentra un documento del ciclo cerrado e intenta identificar qué acciones están disponibles. | Ambos | Puede consultar y descargar; entiende que el ciclo está en modo consulta. |
| Indica que un documento no aplica y explica el motivo. Después vuelve a solicitarlo. | Ambos, con permisos de edición | Encuentra la acción en el indicador, diferencia No aplica de falta de carga y comprende cuándo vuelve a admitir PDF. |

La persona de Colegio no debe necesitar acceder al listado institucional ni administrar la biblioteca. Para probar No aplica, usar un indicador sin PDF. Eliminar un permanente de la biblioteca y desvincularlo de un indicador son tareas distintas; registrar si esa diferencia resulta comprensible.

## Registro por participante

Completar un registro por persona, identificada por su perfil o un código de prueba; no se necesitan contraseñas ni datos de estudiantes.

| Dato | Completar |
| --- | --- |
| Fecha y perfil | Pendiente |
| Dispositivo y forma de interacción | Pendiente |
| Tarea | Pendiente |
| Resultado: sin ayuda / con ayuda / no completada | Pendiente |
| Dónde dudó o qué esperaba encontrar | Pendiente |
| Comentario de la persona | Pendiente |
| Ajuste necesario y comprobación posterior | Pendiente |

Al finalizar, preguntar qué fue fácil, qué costó y si alguna palabra o confirmación le hizo dudar. Conservar sus observaciones con la tarea concreta, en lugar de registrar solo una valoración general.

## Recorrido PLATAFORMA-01

- Fecha de preparación: 23 de noviembre de 2026.
- Perfil: Administrador de plataforma; el usuario indicó que puede realizar la prueba por ahora.
- Modalidad: tareas individuales por chat y resultado informado por el participante. Esto no equivale a observación directa de la interacción ni a una prueba con lector de pantalla.
- Entorno: vista local de prueba en localhost:4317; disponibilidad comprobada antes de entregar la tarea.

| Tarea | Estado | Evidencia |
| --- | --- | --- |
| Encontrar y abrir Convenio PIE 2026.pdf de CACE | Apertura pendiente de confirmación | El participante comentó la comodidad de la vista; no confirmó la apertura del PDF objetivo. |
| Comodidad visual e identificación de archivos | Observación recibida | El participante informa «se siente comodo» y propone un icono PDF junto al nombre. La captura muestra Documento de otro colegio.pdf; no confirma la apertura del archivo objetivo de la primera tarea. |
| Descargar un PDF y después dos juntos | Observación recibida; nueva comprobación pendiente | El participante propone agregar un icono o destacar Descargar seleccionados al marcar casillas para reconocer la acción con más facilidad. Se incorpora icono de descarga y fondo oscuro. Sigue pendiente la confirmación del participante de que ambas descargas llegan correctamente y la acción resulta fácil de encontrar. |
| Identificar las acciones sobre documentos seleccionados | Observación recibida; ajuste preparado para volver a probar | El participante indica que el recuadro se pierde entre las filas blancas. Se incorporan fondo suave, borde y sombra, contador destacado y posición junto a la cabecera al desplazarse en anchos amplios. Comprobado técnicamente en QA 33; la valoración del participante sigue pendiente. |
| Alineación de los accesos del colegio | Observación recibida; ajuste preparado para volver a probar | La captura de Casa Central muestra Documentos centrado y Revisión a la izquierda. Ambos accesos quedan centrados y con la misma altura en tarjetas y tabla de Colegios. Comprobación técnica en QA 34; valoración del participante pendiente. |

Este recorrido permite recoger dificultades con el perfil de Plataforma. No sustituye los recorridos pendientes con Colegio y Fundación. Los resultados se registrarán únicamente después de recibir la respuesta del participante.

## Inspección mediante Ver otro perfil

Administración de plataforma dispone de Ver otro perfil en el menú y de Revisar otros perfiles en Mi panel. Permite elegir Fundación, Administrador o Colegio y, en este último caso, el establecimiento. El aviso identifica la vista activa; Cambiar vista permite continuar y Volver a mi perfil restaura el panel de Plataforma. La comprobación técnica de esta herramienta está en QA 36.

El participante puede usarla para revisar navegación, filtros, consulta y descarga de documentos. Comienza en solo lectura. En la demo local del dueño puede activarse Permitir cambios en esta demo para ensayar formularios y PDF con los permisos del rol/colegio elegido; el actor sigue siendo la cuenta real y no se atribuye su actividad al Colegio. En producción continúa la consulta. Para validar la experiencia de las personas de Colegio/Fundación, realizar además las tareas con sus cuentas de prueba en el entorno aislado. Los recorridos técnicos del asistente no se registran como tareas completadas por el participante ni sustituyen esas sesiones.

## Cuándo cerrar este punto

La revisión técnica transversal de los cuatro perfiles y del ingreso está registrada en [Revisión de usabilidad por perfiles](revision-usabilidad-perfiles.md). Sus recorridos, comprobaciones DOM y pruebas automatizadas no se registran como tareas completadas por participantes. Usar las vistas corregidas para las próximas sesiones y anotar cualquier nueva dificultad con la tarea concreta.

- Están realizados y registrados los recorridos con ambos perfiles, incluyendo al menos un recorrido móvil.
- Las tareas principales se completan sin ayuda y las personas explican correctamente qué se elimina, qué se conserva y cómo recuperarlo.
- Los problemas que impiden completar una tarea se corrigen y se vuelve a probar la tarea afectada.
- La revisión de accesibilidad con ayudas de asistencia queda registrada con su alcance y los pendientes encontrados.

Esta pauta y las comprobaciones del navegador no constituyen una certificación de accesibilidad. El punto 13 de la lista general permanece en curso hasta completar y revisar estas evidencias.
