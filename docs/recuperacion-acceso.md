# Recuperación de acceso sin sesión en FNI

**UX-RECUPERACION-20261201**, 1 de diciembre de 2026. Emanuel confirma que está bloqueado y que aún no existe una cuenta remitente para enviar correos de FNI. El formulario actual registra una solicitud para administración; no envía un enlace para cambiar la contraseña. Ese circuito no resuelve por sí solo el bloqueo de la persona que administra la plataforma.

## Recuperar ahora desde Hostinger

La persona autorizada que controla la consola del servidor puede restablecer la cuenta existente sin iniciar sesión en el portal. La nueva clave se elige y confirma en la consola con entrada oculta; no se pasa como argumento, variable de entorno, archivo ni mensaje de chat.

Una vez integrada esta corrección en main, ejecutar en **Consola web de Hostinger**:

```bash
cd /root/Beleneduca &&
git pull --ff-only origin main &&
bash scripts/ops/recuperar-acceso.sh ebravo@outlook.cl
```

1. El comando comprueba que la cuenta existe y está activa.
2. Pide una contraseña nueva y su confirmación. El texto permanece oculto al escribir; elegir al menos 12 caracteres y conservar espacios si se usan.
3. Cambia únicamente su clave, cierra sus sesiones activas y deja el evento USER_PASSWORD_RESET con origen server_console. Cuenta, roles, colegio y estado se conservan.
4. Volver al portal e iniciar sesión con la nueva clave. No es un ingreso automático.

La operación usa un contenedor puntual, con el código y la política recibidos por Git montados en modo de solo lectura. Comparte la configuración PostgreSQL de Compose y no requiere desplegar de nuevo la aplicación para ejecutar este restablecimiento. No crea cuentas, activa usuarios, modifica PDF, ejecuta migraciones, detiene el servicio ni envía correo. Una cuenta ausente o inactiva se informa para revisión sin alterarla.

Se comparte el bloqueo con el publicador para impedir operaciones simultáneas. Clave, revocaciones y evento se guardan en la misma transacción; si falla la auditoría se revierte la operación. El evento identifica la consola como actor técnico privilegiado, sin atribuir una sesión de portal a la persona bloqueada. Esta herramienta solo está disponible a quien ya controla la consola/SSH y Docker del servidor; no se agrega una ruta pública para restablecer claves.

El comando conserva explícitamente la entrada estándar abierta y desactiva la terminal del contenedor para recibir la clave sin eco ni saltos añadidos. Usa las opciones documentadas de [Docker Compose run](https://docs.docker.com/reference/cli/docker/compose/run/). Los campos de usuario, sesiones y auditoría utilizados existen también en la revisión b669752: no se consulta ni modifica la tabla de roles. actor_roles es JSON y puede registrar el actor técnico sin migrar el enum Role.

Si las claves no coinciden o no cumplen la política, volver a ejecutar el comando. Ante un error de conexión o de estado, revisar el mensaje; no ejecutar semillas, borrar volúmenes o crear un usuario sustituto para resolverlo.

## Guardar y autocompletar el acceso

El formulario de ingreso utiliza username y current-password y deja de bloquear el autocompletado mediante campos de solo lectura o marcas que excluyen gestores. La decisión de guardar la clave corresponde a la persona y a su navegador; FNI no conserva una copia legible ni la almacena en el código o en localStorage.

Este cambio de interfaz se activa al publicar la versión actualizada con el procedimiento habitual. La recuperación por consola anterior funciona antes de recrear la app.

## Recuperación automática pendiente

Hace falta una cuenta remitente y su configuración segura en el servidor. El contacto institucional de privacidad no se sustituye por ese remitente técnico. Las credenciales del correo deberán quedar fuera del repositorio y del chat, en la configuración protegida del VPS.

El flujo a desarrollar y comprobar con ese remitente será: ingresar correo → respuesta genérica → enlace enviado a la dirección registrada → elegir/confirmar clave sin sesión → cerrar sesiones y volver a ingresar. Debe incluir códigos aleatorios, almacenamiento de su huella, un solo uso, vencimiento, límites por cuenta y origen, dirección pública HTTPS configurada, avisos de restablecimiento y registro sin contraseñas/enlaces secretos. No revelar si existe una cuenta ni cambiarla por solicitar un enlace. Referencia: [OWASP Forgot Password Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

Todavía no se habilitan enlaces de correo, SMS ni segundo factor. La interfaz describe la solicitud manual como ayuda para entrar y no anuncia envío automático. La configuración del remitente y la comprobación de entrega real quedan pendientes de coordinación.
