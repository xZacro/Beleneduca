# Preparación de la demostración local de FNI

Preparado el 30 de noviembre de 2026. La publicación se realizará solamente después de confirmar la aprobación de la Fundación y revisar las condiciones de la entrega.

## Acceso desde el escritorio y material actualizado

El 1 de diciembre de 2026 se preparan estos elementos en el escritorio de la persona que presenta:

- **FNI - Abrir demo**: acceso al `Abrir FNI demo.cmd` de este proyecto, con su directorio de trabajo correcto. Inicia la demo si está apagada o reutiliza el proceso disponible y abre Documentos en el navegador habitual.
- **FNI - Archivos de prueba**: abre la subcarpeta de nueve PDF nuevos y ficticios, organizados para varios archivos por indicador, permanentes/versiones, otro colegio y recuperación desde Papelera. No se cargan automáticamente.
- **FNI - Presentación**: carpeta con `Guia para presentar FNI.pdf`, cuatro páginas para un recorrido de 15 a 20 minutos, guion en texto y explicación de los ejercicios. El paquete visible no contiene archivos de configuración ni datos del servidor.

La copia de trabajo está en `demo-local/Presentacion FNI - 2026-12-01`. Esta guía actualizada incorpora Ver PDF, perfiles de consulta, Usuarios en ventanas, Seguridad y privacidad y la versión revisada de Actividad y seguridad. Explica el límite de gestión de cuentas del modo JSON y que las acciones de Plataforma no cuentan como trabajo de una cuenta Colegio. La guía inicial de noviembre se conserva por separado.

`scripts/demo/crear-accesos-escritorio.ps1` instala el paquete preparado, comprueba los destinos y los hashes y se detiene si existen elementos con esos nombres, para conservar material anterior. No mueve ni reemplaza la carpeta FNI que ya estaba en el escritorio.

Se verificaron el arranque desde proceso apagado y la reapertura usando el mismo proceso a través del acceso real, con la apertura del navegador desactivada durante la comprobación. Se conservaron los 12 archivos de datos/ensayos comprobados, excluyendo únicamente la fecha operativa de actualización. Los diez PDF del paquete (guía y nueve ejemplos) suman trece páginas renderizadas y revisadas; QA 48 registra alcance y pendientes.

## Apertura para la persona que presenta

Hacer doble clic en **Abrir FNI demo.cmd**, en la raíz del proyecto. La primera apertura prepara las pantallas; las siguientes reutilizan la preparación si el código y la compilación coinciden. Se abre `http://127.0.0.1:4318/foundation/documents` en el navegador habitual.

La carpeta **demo-local** reúne:

- `Guia de demostracion FNI.pdf`: preparación, guion de 10 a 15 minutos, pauta de observaciones y decisión al terminar.
- `ACCESO_DEMO.txt`: acceso exclusivamente local. No modifica ni contiene una clave del portal publicado.
- `archivos/`: siete PDF válidos de una página, marcados como ficticios. El acta se reserva para cargar durante la presentación.
- `Observaciones.md`: pauta editable. Se copia solo si falta y se conserva al volver a abrir.
- `Publicacion despues de aprobar.md`: procedimiento de entrega, respaldo, migraciones, comprobaciones y condiciones de reversión. Preparado, no ejecutado en Hostinger.
- `Resultado del ensayo.json`: resultados del recorrido técnico con los documentos ficticios.

**Ver otro perfil** comienza en solo lectura. En esta demo, la cuenta de Plataforma puede marcar **Permitir cambios en esta demo** antes de **Abrir vista** para probar formularios y documentos. El aviso azul **Demo · Edición habilitada** identifica el modo y la persona responsable. Se respetan los permisos del perfil, el colegio seleccionado y los ciclos cerrados. Las acciones se registran a nombre de la cuenta real y no se cuentan como trabajo de una cuenta Colegio. Para volver a consulta, usar **Cambiar vista** y desmarcar la opción; **Volver a mi perfil** sale de la vista. La gestión de cuentas, las contraseñas y los accesos siguen bloqueados desde otro perfil; se conserva además el límite de guardado de cuentas del almacenamiento de esta demo.

Esta opción exige conjuntamente una cuenta de Plataforma, entorno distinto de producción, `FNI_DEMO_MODE=true`, `FNI_DEMO_PROFILE_EDIT=true`, almacenamiento `json` y escucha `127.0.0.1`. El lanzador establece esas condiciones exclusivamente en su proceso local. El servidor las verifica en cada solicitud, además de una lista compartida de operaciones permitidas; alterar el navegador no habilita la edición en producción o PostgreSQL. No hay migración de base de datos. Evidencia y alcance en QA 49.

## Separación del entorno

La demostración usa JSON en `demo-local/datos`, puerto 4318 y dirección de escucha `127.0.0.1`. La vista de desarrollo habitual del puerto 4317 mantiene su carpeta anterior. No se copian sus documentos ni se usa la base de producción. Los nombres de colegios y las cuentas de demostración proceden del catálogo de desarrollo existente; los PDF y las respuestas del ensayo son ficticios. El correo SMTP se desactiva en el proceso de demostración.

El archivo de apertura comprueba la identidad y la carpeta del servicio antes de enviar credenciales de prueba. Si el puerto está ocupado por otro servicio, se detiene sin cerrarlo. El proceso se ejecuta oculto y separado de la ventana de apertura. Después de reiniciar el computador basta abrir nuevamente el acceso. Cerrar el navegador no borra el ensayo.

La preparación de datos inicial es idempotente mediante claves de carga y un estado de preparación. Abrir la demostración después de ensayar no restablece ni borra los cambios de la persona. Las notas y los archivos locales existentes no se sobrescriben. Si se cambia el código del servidor mientras la demostración está encendida, preparar de nuevo su proceso antes de una nueva sesión; no se ofrece recarga automática del servidor.

`demo-local` se excluye de Git y del contexto Docker. `scripts/demo` también se excluye de la imagen de producción. `FNI_API_HOST` restringe la escucha local; al omitirlo se mantiene el comportamiento de despliegue anterior. El modo opcional de edición de perfiles requiere las condiciones anteriores y se rechaza en producción.

## Escenario preparado

**Papelera visible:** en Documentos, pulsar Papelera en la cabecera, junto a Actualizar lista y Subir documento. Si se filtró un colegio, abre directamente sus eliminados; en Todos los colegios, pide elegir uno. No es necesario entrar mediante el nombre de un colegio en la fila de un PDF. Comprobado en QA 51.

Desde el 1 de diciembre, la carga de documentos del ciclo permite elegir varios PDF juntos, revisar/quitar elementos y subirlos al mismo indicador. Hasta 100 archivos, 10 MB por PDF y 100 MB por grupo. La ventana muestra resultado por archivo y reintenta solo los pendientes, conservando su clave de carga. Detener carga completa el archivo en curso y deja los demás pendientes; la continuación requiere mantener abierta esa ventana. Agregar PDF en evaluación/formulario/revisión usa la misma ventana con el indicador preseleccionado. Los permanentes y sus nuevas versiones mantienen su flujo individual. Guía/guion del escritorio actualizados; comprobaciones en QA 50.

- CACE / 2026: anexo e informe del ciclo en el mismo indicador, junto al permanente actual.
- Permanente actual usado en dos indicadores del colegio y en un ciclo cerrado de prueba.
- Versión anterior conservada en el ciclo **Ciclo 2025 (demostración)**.
- CCOC: permanente propio para mostrar filtros y aislamiento.
- Papelera: documento ficticio listo para recuperar.
- Acta disponible en disco para mostrar una carga nueva sin cambiar el nombre.

## Ensayo técnico y límites

`node scripts/demo/ensayar-demo.mjs` verifica sesión de Plataforma, coexistencia de archivos, nombres y bytes de descargas, descarga conjunta, eliminación múltiple y recuperación, conservación de evidencia cerrada al eliminar un permanente, recuperación de biblioteca, revinculación, aislamiento por colegio y rechazo de escrituras en vistas/ciclos cerrados. Los PDF del escenario se recuperan al terminar.

El recorrido de navegador se registra en QA 42, con su alcance real. No se registra como prueba realizada por personas usuarias ni como aprobación institucional. Los pendientes de privacidad, accesibilidad y validación con Colegio/Fundación siguen separados del ensayo técnico.

## Publicación posterior

La guía específica de operaciones se conserva en `scripts/demo/material/Publicacion despues de aprobar.md` y se copia al paquete local. Tiene pasos para registrar la versión anterior, construir las imágenes, pausar cargas, respaldar PostgreSQL y documentos, revisar los archivos de respaldo, aplicar solo migraciones y comprobar los PDF existentes. No ejecuta las semillas de demostración en producción.

Faltará comprobar la instalación real y ensayar su restauración antes de publicar. Este trabajo no modifica el estado de publicación del plan de Documentos.
