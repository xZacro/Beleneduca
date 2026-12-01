# Entrega para Hostinger, 1 de diciembre de 2026

La versión acumula las mejoras revisadas de documentos, perfiles, actividad y seguridad. La decisión final de contraseña es **mínimo 12 y máximo 128 caracteres**, sin composición obligatoria. La interfaz muestra el mínimo; se conservan acceso y claves existentes. El segundo factor sigue pendiente y no se simula en producción. La decisión de 12 se registra como ajuste de facilidad de uso, inferior a la referencia de contraseña sin segundo factor, en [Seguridad y privacidad](seguridad-privacidad.md).

## Flujo aprobado: Git y terminal de Hostinger

El usuario confirma el 1 de diciembre de 2026 que Belén ya aprobó los cambios y solicita recibirlos mediante Git para ejecutar solo comandos en la terminal. Este es el camino principal; el paquete local queda como alternativa opcional.

La versión se integra con `main`, conservando el ajuste de nombres de PDF ya publicado. Antes de integrarla se comprueban la aplicación, las API JSON/PostgreSQL y la imagen de producción en CI. Los datos, `.env`, respaldos, ensayos persistidos de demo e informes internos permanecen excluidos.

Una vez publicada la revisión aprobada en `origin/main`, ejecutar en **Consola web de Hostinger**:

```bash
cd /root/Beleneduca && git pull --ff-only origin main && bash scripts/ops/publicar-version.sh "$(git rev-parse HEAD)"
```

El avance debe ser directo y la carpeta no debe tener cambios locales. Si no puede avanzar, se detiene; no usar `reset --hard`, semillas ni borrado de volúmenes. El script comprueba la revisión recibida, construye las imágenes, respalda, aplica migraciones y verifica la app como se detalla debajo. No se necesita enviar ZIP ni archivos desde el computador.

Para una comprobación previa sin pausar/publicar, después de recibir el código se puede ejecutar:

```bash
bash scripts/ops/publicar-version.sh --check "$(git rev-parse HEAD)"
```

La aprobación institucional está registrada; los resultados del despliegue y la comprobación con los datos reales se registrarán después de ejecutar el comando en el VPS.

## Alternativa opcional: preparar un paquete local

1. Completar lint, compilación, pruebas JSON y PostgreSQL en datos temporales; registrar resultados en QA 54.
2. Guardar la versión revisada en una rama local. No incluir `.env`, datos, notas de demo, respaldos ni informes internos de privacidad; están excluidos.
3. Con la carpeta de trabajo limpia, ejecutar `npm run ops:prepare-release`.
4. El generador crea una carpeta en `entregas/` con el paquete Git, SHA-256/revisión fija, un acceso para enviarlo por SSH y un archivo LEEME con comandos exactos. Comprueba el paquete con Git antes de entregarlo. La carpeta está excluida de Git y Docker.

El paquete permite transferir una revisión sin depender de una descarga de GitHub. Contiene código e historial de Git: conservarlo con acceso restringido. Su preparación no contacta ni cambia el VPS. Una revisión recibida solo por paquete debe sincronizarse con el repositorio antes de volver a usar `git pull origin main`.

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

## Límite de la comprobación local

No hay Docker instalado en este computador. Las pruebas locales del publicador usan contenedores simulados; las migraciones y las API se prueban con PostgreSQL temporal real. CI incluye construcción de la imagen y comprobación con PostgreSQL antes de integrarla. La construcción con configuración real y la comprobación final del VPS siguen siendo pasos de publicación. La copia externa y el ensayo de restauración de producción requieren coordinación con TI.
