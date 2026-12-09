# Entrega de documentos permanentes, 9 de diciembre de 2026

## Alcance aprobado

- Pestaña Documentos permanentes dentro de Revisión, para consultar la biblioteca del mismo colegio sin perder el ciclo ni los filtros de indicadores.
- Lista central de Documentos con Todos, Del ciclo y Permanentes; categorías y versiones como filtros adicionales.
- Nombre Adjuntar desde permanentes y explicación de que se elige un PDF ya guardado del mismo colegio, sin volver a cargarlo.
- Cabeceras consistentes, Papelera como acceso secundario y enlace de regreso al lugar de origen, conservando los filtros.
- Manual unificado del 9 de diciembre en PDF, HTML y Markdown; la copia para compartir está en `output/pdf/Manual de uso FNI - 2026-12-09.pdf`.

Esta entrega no modifica respuestas, reglas de cálculo de avance, aprobación de indicadores, API, permisos, base de datos ni archivos existentes. El nuevo flujo de carga y validación compartida entre Colegio y Fundación, discutido a partir del caso CAMV, queda pendiente de definición e implementación. Subir un PDF no completa por sí solo las respuestas de un indicador ni lo aprueba.

## Publicación mediante Git y terminal

Después de integrar la versión comprobada en `origin/main`, ejecutar en Consola web de Hostinger:

```bash
cd /root/Beleneduca && git pull --ff-only origin main && bash scripts/ops/publicar-version.sh "$(git rev-parse HEAD)"
```

Se utiliza el publicador existente, que comprueba la revisión, construye la imagen, respalda la base y los PDF, aplica las migraciones pendientes y comprueba la disponibilidad. No reinicia datos ni ejecuta semillas. Si falla, conservar la salida y seguir las instrucciones de [la guía de publicación](entrega-servidor-20261201.md); no forzar un reemplazo de datos o de la historia Git.

La preparación e integración en GitHub no acreditan una publicación en el VPS. Registrar el resultado del comando y la comprobación posterior antes de informar que los cambios están disponibles.

## Comprobación después de publicar

1. Abrir Revisión de un colegio y alternar Revisión de indicadores / Documentos permanentes. Comprobar que la biblioteca corresponde al colegio elegido y que se conservan los filtros al regresar.
2. Abrir Documentos desde Colegios, cambiar de vista y regresar con Volver a Colegios. Confirmar que se recuperan la búsqueda y el ciclo original.
3. Abrir un PDF anterior sin modificarlo y verificar que se muestra con su nombre, colegio y ubicación correctos.
4. Comprobar que en Evidencias aparece Adjuntar desde permanentes con su explicación. Para probar una vinculación, usar únicamente un indicador y un PDF de prueba designados; no alterar documentos reales para comprobar la actualización.
5. Entregar el manual después de comprobar la versión publicada. Sus apartados 4 y 5 explican los permanentes; el 6, la eliminación y recuperación.

## Evidencias de preparación

Las comprobaciones locales, la revisión del manual y el límite de esta entrega quedan registrados en el apartado 60 de [QA](qa-manual-checklist.md). GitHub Actions comprueba adicionalmente PostgreSQL y la imagen de producción antes de integrar la rama. La verificación con los datos reales del servidor permanece como paso posterior al comando de Hostinger.
