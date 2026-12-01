# Entrega para Hostinger, 1 de diciembre de 2026

La versión acumula las mejoras revisadas de documentos, perfiles, actividad y seguridad. La decisión final de contraseña es **mínimo 12 y máximo 128 caracteres**, sin composición obligatoria. La interfaz muestra el mínimo; se conservan acceso y claves existentes. El segundo factor sigue pendiente y no se simula en producción. La decisión de 12 se registra como ajuste de facilidad de uso, inferior a la referencia de contraseña sin segundo factor, en [Seguridad y privacidad](seguridad-privacidad.md).

## Preparar un paquete local

1. Completar lint, compilación, pruebas JSON y PostgreSQL en datos temporales; registrar resultados en QA 54.
2. Guardar la versión revisada en una rama local. No incluir `.env`, datos, notas de demo, respaldos ni informes internos de privacidad; están excluidos.
3. Con la carpeta de trabajo limpia, ejecutar `npm run ops:prepare-release`.
4. El generador crea una carpeta en `entregas/` con el paquete Git, SHA-256/revisión fija, un acceso para enviarlo por SSH y un archivo LEEME con comandos exactos. Comprueba el paquete con Git antes de entregarlo. La carpeta está excluida de Git y Docker.

No se necesita publicar los cambios en el repositorio público para transferir este paquete al servidor propio. El paquete contiene código e historial de Git: conservarlo con acceso restringido. Su preparación no contacta ni cambia el VPS. Antes de volver al procedimiento basado en `git pull origin main`, sincronizar esta revisión con el repositorio; recibir un paquete local no actualiza la rama remota.

## Recibir y publicar en la instalación existente

Servidor conocido: `69.62.88.129`; proyecto confirmado por el usuario: `/root/Beleneduca`. El acceso de envío usa `scp` y puede solicitar autenticación SSH; no guarda contraseñas. Verificar la huella con Hostinger si es la primera conexión. Las credenciales del portal y del servidor son distintas.

1. Enviar los dos archivos mediante el acceso generado. La web sigue funcionando.
2. En Consola web ejecutar la línea `--preparar` de LEEME. Verifica SHA-256 y revisión, exige `main` sin cambios locales y recibe el código solo mediante avance directo. Si la historia diverge, detenerse y resolverla; no forzar `reset` ni sobrescribir datos. Comprueba Compose, procesos actuales y PostgreSQL sin recrearlos.
3. En la ventana acordada, ejecutar la línea `--publicar` de LEEME. Habrá una pausa de cargas durante respaldo/migración. No dejar otra actualización o cambios de código en curso.

El publicador exige la revisión exacta y una instalación ya en ejecución. Impide dos publicaciones simultáneas con un bloqueo de sistema y crea una carpeta de respaldo exclusiva. Mantiene Caddy y PostgreSQL en ejecución; conserva los volúmenes y la configuración `.env` existente.

Orden del publicador:

1. Conservar la imagen anterior mediante una etiqueta de recuperación.
2. Construir imágenes `app` y `seed` con la app actual en funcionamiento. La segunda imagen aporta herramientas de migración: **no se ejecuta su comando de semillas**.
3. Pausar `app` y generar `pg_dump` en formato personalizado; comprobar que su catálogo puede leerse.
4. Copiar el volumen completo `/app/server/.data`, incluidos PDF y `audit-proof`; comprobar que el archivo puede listarse. Los respaldos y metadatos quedan bajo `backups/despliegue-<fecha>/` con acceso restringido.
5. Aplicar únicamente `npm run db:deploy`, incluidas las migraciones acumuladas de evidencias, permanentes, perfiles, No aplica, recuperación e índices de actividad.
6. Recrear solo `app` y comprobar `/api/ready`. No ejecutar `db:seed`, `db:push`, borrado de volúmenes ni reinicio de datos reales.

## Fallos y recuperación

- Si falla la construcción, no se pausa la app anterior.
- Si falla un respaldo antes de migrar, se intenta reiniciar el contenedor anterior y se conserva lo generado para inspección.
- Si falla una migración o la nueva app, se detiene la app y se informa la fase y carpeta de respaldo. No hay restauración automática ni downgrade sobre un esquema parcialmente migrado.
- La imagen anterior y los respaldos permiten preparar una recuperación supervisada. TI debe restaurar base y volumen desde el mismo respaldo y comprobarlos juntos antes de reabrir. La lectura de un catálogo de `pg_dump`/tar no equivale a un ensayo completo de restauración de producción.

## Comprobación después de publicar

- Confirmar disponibilidad y acceso por HTTPS con una cuenta existente.
- Abrir un PDF anterior y verificar que conserva su indicador/colegio; consultar permanentes y papelera.
- Con una cuenta y archivos designados para prueba, comprobar carga múltiple, descarga, eliminación recuperable y restauración sin afectar documentos reales.
- Colegio solo consulta su establecimiento. La vista de otro perfil sigue sin permitir cambiar credenciales y la edición de demo permanece desactivada en producción.
- Crear/cambiar/restablecer una clave de exactamente 12 caracteres solo en una cuenta de prueba autorizada; 11 debe rechazarse. No reutilizar las claves ficticias de las pruebas automáticas.
- Registrar resultado, observaciones y aprobación institucional. Los puntos de validación humana y publicación del plan original no se marcan completos por preparar el paquete.

## Límite de esta preparación

No hay Docker instalado en este computador. Las pruebas de publicación usan contenedores simulados; las migraciones y las API se prueban con PostgreSQL temporal real. La construcción y comprobación de la imagen en el VPS siguen siendo pasos de publicación. La copia externa y el ensayo de restauración de producción requieren coordinación con TI.
