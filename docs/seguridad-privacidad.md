# Seguridad y privacidad transversal

Ficha: **UX-SEGURIDAD-20261123**. Fecha: 23 de noviembre de 2026.
Estado: implementación local; revisión técnica y validación con personas se registran por separado.

## Persona, tarea y problema

Cualquier persona con cuenta de Colegio, Fundación, Administración o Plataforma debe poder reconocer su cuenta, cambiar su contraseña y entender cómo cuidar los datos que usa en FNI. La pantalla anterior exigía solo cuatro caracteres, mostraba acciones habilitadas durante la vista de otro perfil y presentaba la identidad en cuatro cajas, incluso sin colegio asociado.

La Fundación confirmó en esta conversación que aún no ha definido el contacto de privacidad. Los PDF pueden contener datos de trabajadores, estudiantes y apoderados. No hay autorización institucional para publicar un aviso completo ni para designar al desarrollador como receptor de solicitudes.

## Alcance implementado

- Ruta existente `/account/security`, accesible desde el mismo menú en todos los perfiles, titulada **Seguridad y privacidad**.
- Dos secciones: **Acceso a mi cuenta** y **Privacidad y datos**. La URL conserva la sección de privacidad y funciona al recargar.
- Nombre, correo y perfiles de la cuenta real en un resumen compacto. El colegio solo aparece cuando corresponde. Durante una vista de prueba se distingue el perfil observado del de la cuenta real.
- Campos de contraseña con mostrar/ocultar, etiquetas persistentes, autocompletado apropiado, ayuda, errores asociados y foco en el primer campo incorrecto. Permiten pegado y gestores de contraseñas.
- Campos y envío desactivados al revisar otro perfil. El botón **Ir a la seguridad de mi cuenta** sale de la vista, registra el regreso cuando la API está disponible y recarga directamente la ruta de seguridad propia para descartar las cachés del contexto anterior. Se mantienen las barreras de API y servidor existentes.
- Regla compartida entre navegador y servidor: nuevas claves de **12 a 128 puntos de código Unicode**, por decisión aprobada el 1 de diciembre de 2026; frases con espacios, sin composición obligatoria ni renovación periódica. Se conservan exactamente los caracteres introducidos, sin recortes silenciosos. Una lista local acotada rechaza algunas claves obvias y variantes institucionales; no consulta servicios externos ni constituye una comprobación exhaustiva de filtraciones.
- La regla se aplica al cambio personal, al alta/restablecimiento por administración en Prisma y a claves proporcionadas mediante `db:user:upsert`. Las claves existentes siguen verificándose como antes; las semillas de demostración conservan sus credenciales de prueba.
- El cambio personal mantiene la sesión actual y revoca las demás sesiones de la misma cuenta en ambos proveedores. Se corrigió JSON, que antes anunciaba ese cierre sin realizarlo. Las escrituras locales de cuentas y sesiones publican archivos completos mediante reemplazo; Prisma conserva su transacción.
- La administración inicia los campos de clave vacíos, reutiliza mostrar/ocultar y presenta el error de restablecimiento junto a esa acción.
- Privacidad explica las categorías de cuenta, acceso/actividad y documentos; propone minimizar los datos cargados y cuidar las descargas. Identifica como pendientes el contacto específico y el aviso institucional. No recibe solicitudes ni archivos sensibles y no exige aceptación de un aviso incompleto.

## Criterios observables de aceptación

| Tarea | Resultado esperado |
| --- | --- |
| Reconocer la cuenta | El resumen identifica a la persona autenticada y su perfil real; el colegio aparece solo en cuentas asociadas. |
| Revisar otro perfil | Los tres campos, sus controles de visibilidad y el envío están desactivados; regresar abre la seguridad propia sin la vista anterior. |
| Cambiar clave | La ayuda se ve antes del error; enviar vacío enfoca el primer campo; mostrar/ocultar no borra el contenido; la API rechaza las mismas claves inválidas. |
| Mantener el acceso | Una clave anterior corta permite iniciar sesión; solo las nuevas deben cumplir la regla. El cambio no afecta sesiones de otra cuenta. |
| Cerrar otras sesiones | Tras cambiar, la sesión que lo hizo funciona; las otras del mismo usuario reciben 401; la clave anterior deja de iniciar sesión. |
| Crear/restablecer | Administración aplica la misma validación y un intento inválido no altera la clave ni revoca sesiones. Un restablecimiento válido revoca las sesiones del destinatario. |
| Entender privacidad | Se distinguen orientación y aviso aprobado; el contacto pendiente no se presenta como canal habilitado ni se inventa un correo. |
| Usar con teclado/móvil | Etiquetas, foco, nombres de controles y estados legibles; sin desplazamiento horizontal de la página a 320 px en las vistas comprobadas. |

## Referencias y límites

### Política de contraseñas y propuesta de mejora

El 1 de diciembre de 2026 se acuerda con el usuario bajar el mínimo de 15 a **12 caracteres**, manteniendo el máximo de 128, las frases únicas, espacios/números/símbolos permitidos y ninguna combinación obligatoria. La ayuda visible indica Mínimo 12 caracteres y permite una frase con espacios. No se requiere renovación periódica automática; un indicio de exposición requiere atención y cambio coordinado.

Es una decisión de facilidad de uso, inferior a la referencia de 15 caracteres de [NIST SP 800-63B-4, Password Verifiers](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/) y [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) para contraseña como único factor. No se presenta el mínimo de 12 como conformidad con esa referencia. El segundo factor por teléfono es una mejora futura: no está implementado ni habilitado por esta entrega. Se propone evaluar una aplicación autenticadora y recuperación segura con TI, comenzando por perfiles privilegiados.

La misma validación protege altas/restablecimientos de administración, cambios personales y el comando de cuentas, con navegador y servidor compartiendo la regla. Los inicios de sesión con claves existentes y las credenciales de demostración conservan su comportamiento. Esta revisión no cambia claves, fuerza restablecimientos ni envía secretos a servicios externos.

El bloqueo local de claves previsibles es acotado. Ampliar/verificar esa lista, proteger los intentos repetidos y reforzar recuperación/MFA siguen siendo tareas de seguridad propias, no capacidades que se consideren completadas por cambiar este texto. Un proceso para actualizar cuentas antiguas requiere acordar comunicación y recuperación con la Fundación. No se declara conformidad integral de NIST o ASVS.

La ayuda visible se expresa en lenguaje sencillo y se comparte en Cambio de contraseña y Usuarios. La vista de otro perfil explica que la contraseña solo se cambia desde la cuenta propia, incluso cuando la demo permite editar formularios/PDF.

- Se sigue la ficha de mejora y los principios públicos de [ISO 9241-210:2019](https://www.iso.org/standard/77520.html), como establece la [guía de contribución](guia-contribucion.md). Se requiere todavía observar la tarea con personas usuarias; esta revisión técnica no equivale a esa prueba ni a una certificación.
- Objetivo WCAG 2.2 AA; selección para este cambio: 1.3.1, 1.4.3, 1.4.10, 1.4.11, 2.1.1, 2.4.7, 3.3.1, 3.3.2, 3.3.8 y 4.1.3. Las pruebas descritas no constituyen una evaluación completa con lectores de pantalla ni de todos los criterios.
- Selección de seguridad basada en autenticación, autorización y sesiones de [OWASP ASVS 5.0.0](https://asvs.owasp.org/). No se declara verificación integral de ASVS.
- La longitud y las facilidades de contraseña adoptan recomendaciones seleccionadas de [NIST SP 800-63B-4, Password Verifiers](https://pages.nist.gov/800-63-4/sp800-63b.html#passwordver). No se declara cumplimiento íntegro de NIST; quedan por evaluar, entre otros, protección de intentos repetidos, recuperación y autenticación multifactor.

Al 23 de noviembre de 2026 se considera la [Ley 19.628 en su versión vigente desde el 21 de octubre de 2026](https://www.bcn.cl/leychile/navegar?idNorma=141599&idVersion=2026-10-21). La reforma de la [Ley 21.719 entra en vigor el 1 de diciembre de 2026](https://www.bcn.cl/balance-legislativo/detalle/ficha_LEY_21719_2024-12-13). El contenido definitivo, las bases del tratamiento y el procedimiento de derechos deben validarse institucionalmente según el régimen aplicable al publicarlos. No se presenta la portabilidad como un derecho ya vigente en esta fecha.

Estas medidas técnicas no acreditan por sí solas cumplimiento legal. No se incorporan consentimientos generales, plazos arbitrarios de eliminación ni un canal ficticio de derechos.

## Definiciones institucionales pendientes

El cuestionario interno preparado para la Fundación está en `informes-privacidad/definiciones-fundacion-20261123.md`, junto al diagnóstico y al borrador de aviso anteriores. La carpeta sigue excluida del repositorio y de la publicación.

Se requiere: entidad responsable y relaciones con colegios/proveedores; contacto y suplencia; finalidades y habilitación por categoría; datos de menores y otros datos delicados; permisos; conservación y respaldos; alojamiento/transferencias; procedimiento de derechos accesible sin cuenta y verificación proporcionada; incidentes; aprobación y revisión del aviso.

MFA, VPN/SSO de la Fundación, pantalla de sesiones propias con revocación independiente y un flujo institucional de derechos quedan fuera de este bloque. Requieren su propio alcance y coordinación con TI/los responsables institucionales.

## Evidencia y estado

- Compilación y lint: correctos.
- Suite JSON y pruebas unitarias: **71/71** correctas.
- Suite Prisma con PostgreSQL temporal, migraciones y datos ficticios: **55/55** correctas; servicio temporal detenido al finalizar.
- Las pruebas de contraseña modifican únicamente cuentas de bases temporales. No se cambia la contraseña real del usuario ni la del propietario de la vista previa local.
- Revisión visual, perfiles y tamaños: se registra el resultado final en [la evidencia de esta ficha](qa/seguridad-privacidad-20261123.json). Las comprobaciones de DOM son verificaciones seleccionadas, no una auditoría automática completa de accesibilidad.
- Publicación en Hostinger: pendiente; este bloque se entrega primero para revisión local.
