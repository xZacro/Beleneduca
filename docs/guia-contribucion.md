# Guia de contribucion

Esta guia resume como trabajar en `fni-portal` sin romper contratos, duplicar logica ni mezclar responsabilidades.

## Antes de cambiar codigo

1. Lee `README.md` para entender scripts, variables y validacion basica.
2. Revisa `docs/guia-arquitectura-buenas-practicas.md` para ubicar la capa correcta.
3. Confirma si el cambio afecta frontend, backend, persistencia o documentacion.
4. Busca si ya existe una funcion, hook o helper que resuelva lo mismo.

## Criterios de desarrollo adoptados

Desde el 22 de noviembre de 2026, FNI adopta las siguientes referencias para orientar las mejoras funcionales. El primer alcance es Documentos y las pantallas de evaluacion, formulario y revision donde tambien se utilizan PDF.

Desde el 23 de noviembre el alcance de revision incluye tambien Plataforma, Administracion, Fundacion, Colegio y acceso. La [revision por perfiles](revision-usabilidad-perfiles.md) registra tareas, criterios, prioridades, correcciones y evidencia, manteniendo separadas la inspeccion tecnica y la validacion con personas usuarias.

La ficha [Seguridad y privacidad transversal](seguridad-privacidad.md) aplica el mismo proceso al acceso de todos los perfiles, al cambio de contraseña y a la orientación sobre datos personales. Las definiciones institucionales y el aviso de privacidad se validan por separado.

La ficha UX-DEMO-PERFILES-20261201, en [QA 49](qa-manual-checklist.md#49-edición-opcional-desde-otro-perfil-en-la-demo), aplica estos criterios a la prueba con edición desde otra vista: opción explícita, alcance del perfil/colegio, identidad real en auditoría y bloqueo de producción. Se conserva una única política de operaciones compartida por servidor y cliente.

| Referencia | Uso en FNI |
| --- | --- |
| [ISO 9241-210:2019](https://www.iso.org/standard/77520.html) | Entender la tarea de la persona, definir el resultado esperado y revisar la solucion con usuarios cuando sea posible. Se utilizan los principios generales publicados por ISO. |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Adoptar AA como objetivo de accesibilidad y comprobar los criterios que afecte cada cambio, incluyendo teclado, foco, etiquetas, mensajes y visualizacion. |
| [OWASP ASVS 5.0.0](https://asvs.owasp.org/) | Seleccionar requisitos de seguridad segun la funcion. Para documentos, comenzar por autorizacion y manejo de archivos. |

Esta adopcion establece una forma de trabajo. La conformidad completa con WCAG, la verificacion completa de ASVS y una certificacion ISO requieren un alcance y una evaluacion propios. No se consideran obtenidas por incorporar estas referencias.

### Como aplicar los criterios a una mejora

1. Describir quien necesita hacer que tarea y en que contexto.
2. Definir resultados observables antes de implementar, incluyendo permisos y casos de error.
3. Revisar todas las pantallas que participan en ese recorrido y reutilizar los componentes compartidos.
4. Elegir los criterios y las pruebas pertinentes de la [lista de QA](qa-manual-checklist.md#11-criterios-para-las-mejoras-de-documentos). Reutilizar las pruebas existentes.
5. Registrar lo comprobado, los hallazgos y la siguiente accion. Cuando se revise con usuarios, anotar dificultades observadas y ajustar la solucion.

La ficha puede quedar en la tarea, en la descripcion del PR o en el registro de QA. Mantener una sola ficha por mejora y enlazarla desde los demas lugares.

### Ficha de una mejora

- Identificador y fecha.
- Persona, tarea y problema que se quiere resolver.
- Alcance, pantallas y roles involucrados.
- Resultado esperado y criterios de aceptacion observables.
- Referencias aplicables, con version e identificador del criterio cuando corresponda.
- Entorno y version probada, indicando si es propuesta, mock, desarrollo local o produccion.
- Metodo y evidencia, incluyendo resultado esperado y resultado real.
- Estado por criterio, hallazgos y siguiente accion.

Usar estos estados para cada criterio y delimitar lo que cubre la evidencia.

| Estado | Significado |
| --- | --- |
| Verificado | Se ejecuto la comprobacion y se obtuvo el resultado esperado en el entorno indicado. |
| Pendiente | Falta comprobarlo, implementarlo o corregir un hallazgo. Explicar cual de estas situaciones aplica. |
| No aplicable | El criterio queda fuera de esa mejora por una razon concreta que debe registrarse. |

Un mock, una inspeccion de codigo y una prueba automatizada aportan evidencia diferente. No extender el resultado de una comprobacion a otras pantallas, roles o entornos. Las casillas sin marcar en QA representan comprobaciones pendientes.

## Donde va cada cosa

- UI nueva o ajuste visual: `src/pages/<dominio>/`
- Navegacion, rutas y guards: `src/app/`
- Contratos y DTOs compartidos: `src/shared/**/apiContracts.ts`
- Logica de negocio reutilizable: `src/shared/fni/`
- Cliente HTTP comun: `src/shared/api.ts`
- Servidor HTTP y validaciones: `server/`
- Persistencia y semillas: `prisma/`
- Documentacion transversal: `docs/`

## Reglas de codigo

- Preferir una sola fuente de verdad para cada regla de negocio.
- Si una logica se repite en varias pantallas, extraerla a `src/shared/` o al backend.
- Mantener funciones pequenas y faciles de probar.
- No confiar en la UI para proteger datos sensibles; validar siempre tambien en el backend.
- No acoplar componentes visuales a estructuras internas de almacenamiento.
- Evitar comentarios que repitan el codigo literal; documentar solo decisiones, reglas o contexto no obvio.

## Contratos y cambios de datos

- Si cambia una respuesta de API, actualizar primero el contrato compartido y luego sus consumidores.
- Si cambia un modelo de datos, revisar tambien `docs/database.md`.
- Si afecta despliegue u operacion, revisar `docs/deployment.md`.
- Si hay cambios de seed o de registros demo, validar que los comandos de `db:seed` y `db:validate` sigan funcionando.

## Validacion minima

Seleccionar las comprobaciones segun el alcance del cambio. Para documentacion, revisar enlaces, coherencia y `git diff --check`. Para cambios en la aplicacion, aplicar las comprobaciones siguientes que correspondan y revisar el recorrido afectado en navegador.

- Cambios generales: `npm run lint`
- Cambios funcionales: `npm run build`
- Cambios de API: `npm run test:api`
- Cambios de auth, usuarios, ciclos o Prisma: `npm run test:api:prisma`
- Cambios de datos: `npm run db:validate`

## Recomendaciones de revision

- Leer el diff por capas, no solo por archivos.
- Confirmar que no se haya duplicado logica ya existente.
- Revisar que los mensajes, placeholders y estados vacios mantengan el mismo criterio en toda la app.
- Verificar que la documentacion actualizada quede alineada con la implementacion.

## Orden sugerido de lectura

1. `README.md`
2. `docs/guia-arquitectura-buenas-practicas.md`
3. `server/api-server.mjs`
4. `server/fni-domain.mjs`
5. `src/app/router.tsx`
6. `src/shared/fni/logic.ts`
7. `src/shared/auth.ts`

Con esto, una persona nueva puede entrar al proyecto, ubicar cada capa y saber como contribuir sin romper el flujo existente.
