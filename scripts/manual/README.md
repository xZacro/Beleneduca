# Manual unificado de FNI

La edición mantenida es `docs/manual-usuario.md`, con PDF y HTML del mismo nombre. La fuente común de contenido está en `contenido-actualizado.json`; `generar-manual-actualizado.py` produce los tres formatos y copia los entregables para compartir a `output/pdf/`.

```text
python scripts/manual/generar-manual-actualizado.py
```

Requiere Python con ReportLab y Pillow. Para el trabajo en Codex, usar el Python y los paquetes resueltos por las dependencias del espacio de trabajo. El generador no inicia servicios, no autentica usuarios, no envía solicitudes al portal y no escribe en sus datos. La versión, la fecha y la carpeta de capturas se definen en el JSON. Las capturas actuales viven en `docs/assets/manual-20261204/`; proceden de la demo con PDF ficticios.

Antes de distribuir una edición, comprobar los nombres y permisos contra el código y la pantalla, renderizar el PDF con Poppler e inspeccionar todas las páginas. Revisar el destino de los enlaces del índice, los límites de carga, los estados cerrados y la explicación de eliminar/desvincular. Registrar la versión, las pruebas y los pendientes en QA; actualizar fecha y capturas cuando corresponda.

`generate-user-manual.mjs` y los manuales separados por perfil son anteriores a las mejoras acumuladas. Se conservan como históricos y no son el procedimiento para regenerar esta edición. No ejecutar sus capturas o datos de ejemplo para preparar un manual nuevo.

El PDF compartido es una copia exacta del PDF bajo `docs/`. La carpeta `output/` está excluida de Git y Docker. La atribución binaria de `docs/manual-usuario.pdf` evita cambios de finales de línea al guardarlo con Git en Windows.
