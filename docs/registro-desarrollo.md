# Registro de desarrollo — SIGAT

Bitácora del avance por sprint, con métricas reales para el informe de la Práctica Empresarial (§13 de la especificación). Las cifras se registran tal como ocurrieron, incluidos los fallos.

## Resumen general

| Sprint | HU planeadas | HU terminadas | Fecha de cierre | Estado |
|---|---:|---:|---|---|
| 1. Base del sistema, roles, registro de activos y migración | 9 | 9 | 25/09/2026 | Terminado, pendiente de aprobación |
| 2. Etiquetas QR, escaneo, hoja de vida y verificación | 8 | — | — | Pendiente |
| 3. Asignaciones, traslados, actas y bajas | 8 | — | — | Pendiente |
| 4. Mantenimientos, alertas y arrendamientos | 7 | — | — | Pendiente |
| 5. Indicadores, reportes, bitácora y configuración | 7 | — | — | Pendiente |
| **Total** | **39** | **9** | | |

---

## Sprint 1 — Base del sistema, roles, registro de activos y migración

**Fecha:** 25/09/2026 (inicio y cierre).
**Entorno:** Windows 11 Pro, VS Code, PowerShell 5.1, Node.js 26.10.0, npm 11.19, Git 2.55, PostgreSQL 18.6 (nativo, sin Docker).

### Historias de usuario

| HU | RF | Descripción | Estado | Evidencia (código) | Casos de prueba |
|---|---|---|---|---|---|
| HU-01 | RF-01 | Inicio de sesión por rol, mensaje genérico, bloqueo tras 5 intentos, cookie httpOnly, cierre de sesión | Terminada | `backend/src/modules/auth/auth.rutas.ts`, `limitador.ts`, `shared/sesion.ts`, `shared/permisos.ts`; `frontend/src/pages/Login.tsx` | CP-01 a CP-08, CP-15 a CP-17, CP-58, CP-59, E2E-01, E2E-02, E2E-04 |
| HU-02 | RF-01 | Usuarios y roles (solo ADMIN), último ADMIN protegido, contraseña temporal y cambio obligatorio | Terminada | `auth/usuarios.rutas.ts`, `auth/contrasena.ts`; `pages/admin/Usuarios.tsx`, `pages/CambiarContrasena.tsx` | CP-09 a CP-14, CP-60, CP-61, E2E-03 |
| HU-03 | RF-02 | Sedes y áreas | Terminada | `catalogos/sedes.rutas.ts`, `areas.rutas.ts`; `pages/admin/Sedes.tsx` | CP-18 a CP-21 |
| HU-04 | RF-02 | Colaboradores (documento único, área, estado laboral) | Terminada | `catalogos/colaboradores.rutas.ts`; `pages/admin/Colaboradores.tsx` | CP-22 a CP-25, E2E-03 |
| HU-05 | RF-02 | Categorías con prefijo y frecuencia de mantenimiento | Terminada | `catalogos/categorias.rutas.ts`; `pages/admin/Categorias.tsx` | CP-26 a CP-28 |
| HU-06 | RF-02 | Registro de activos con código automático | Terminada | `activos/activos.rutas.ts`, `activos.servicio.ts` (`reservarCodigos`); `pages/admin/ActivoFormulario.tsx` | CP-29 a CP-33, CP-57, E2E-02 |
| HU-07 | RF-02 | Listado con filtros, búsqueda y edición de datos permitidos | Terminada | `activos/activos.rutas.ts`; `pages/admin/Activos.tsx`, `ActivoDetalle.tsx` | CP-34 a CP-38, CP-54 a CP-56, E2E-02 |
| HU-08 | RF-02 | Importación del inventario heredado (vista previa, duplicados, incompletos, reporte) | Terminada | `activos/importacion.*.ts`, `shared/texto.ts`, `scripts/generar-legacy.ts`; `pages/admin/Importar.tsx` | CP-45 a CP-53, CP-62, E2E-01 |
| HU-09 | RF-13 | Bitácora automática con valores anteriores y nuevos; trigger que impide UPDATE/DELETE | Terminada | `auditoria/auditoria.servicio.ts`, `shared/prisma.ts` (bloqueo en la aplicación), migración `20260925120152_sprint1_base` (trigger) | CP-08, CP-39 a CP-44, CP-52 |

**Planeadas: 9 · Terminadas: 9.**

### Pruebas

| Métrica | Valor |
|---|---:|
| Casos de prueba diseñados | 66 (54 backend, 8 frontend, 4 extremo a extremo) |
| Aprobados en la 1.ª ejecución | 51 (77,3 %) |
| Fallidos en la 1.ª ejecución | 15 (22,7 %): 3 del backend, 8 del frontend que no llegaron a ejecutarse y 4 E2E |
| Aprobados al cierre del sprint | 66 (100 %) |
| Ejecuciones completas del backend hasta quedar en verde | 3 |
| Ejecuciones completas de E2E hasta quedar en verde | 5 |

El detalle de cada caso está en `docs/casos-de-prueba.md`.

### Fallas encontradas y cómo se corrigieron

| # | Dónde se detectó | Tipo | Falla | Corrección |
|---|---|---|---|---|
| 1 | CP-23 | Aplicación | El error por dato duplicado decía «un campo único» en lugar del campo (p. ej. «documento»). Prisma 7 con el adaptador de PostgreSQL entrega el nombre del índice, no la lista de campos | `shared/errores.ts` extrae el campo del nombre del índice (`Colaborador_documento_key` → `documento`) |
| 2 | E2E-01 a E2E-04 | Aplicación | Tras iniciar sesión, la aplicación regresaba a la pantalla de inicio de sesión. Se vaciaba toda la caché (`queryClient.clear()`) y el proveedor de sesión quedaba suscrito a una consulta eliminada | `hooks/useSesion.tsx` descarta solo las consultas distintas de la sesión |
| 3 | Migración real | Aplicación | **Falso positivo del emparejamiento de responsables:** los equipos del ex empleado «Emilio García Treviño» se asignaron a «Emilio Rivera García», con similitud 0,67 y otro candidato casi empatado (0,61) | Solo se preselecciona una sugerencia con similitud ≥ 0,75 y al menos 0,05 más que la segunda. Las demás se marcan «Dudosa: elija manualmente». Prueba de regresión CP-62 |
| 4 | Ejecución de `npm run dev` | Configuración | Vite se detuvo en Windows con `EBUSY` al vigilar los archivos del reporte de Playwright | `vite.config.ts` ignora `playwright-report`, `test-results` y `e2e` |
| 5 | CP-49 (dos veces) | Generador de datos | Dos de los 9 duplicados no mostraban una diferencia de escritura visible (espacios alrededor; serie numérica en minúsculas) | El generador usa variantes con separadores intermedios y descarta las idénticas |
| 6 | Revisión visual | Generador de datos | Nombres poco realistas («Mónica José María», mezclando géneros): faker trae nombres compuestos | Se generan nombres simples del mismo sexo. Al corregirlo se introdujo un ciclo infinito (en español, `lastName()` ya trae dos apellidos), que se detectó y corrigió |
| 7 | Pruebas del frontend | Infraestructura | Los procesos de Vitest no arrancaban en 60 s: jsdom tardaba ~44 s por proceso y un proceso huérfano (del ciclo infinito de la falla 6) ocupaba un núcleo del procesador | Se terminó el proceso; happy-dom reemplaza a jsdom; los archivos corren uno a la vez |
| 8 | CP-52 | Prueba | La consulta filtraba por `observaciones contains ''`, lo que excluye los valores nulos | Se cuenta por los identificadores registrados en la bitácora |
| 9 | E2E-02, E2E-03, E2E-04 | Prueba | Navegaban antes de terminar el inicio de sesión; buscaban por cargo; escribían con el diálogo aún abierto; la etiqueta incluía « *» | Esperas explícitas y localizadores corregidos; E2E-03 ahora registra primero a la colaboradora |

Por tipo: 3 fallas de la aplicación, 1 de configuración, 2 del generador de datos, 1 de infraestructura y 2 de las pruebas.

### Resultado de la migración (§11.2)

Se ejecutó la migración real del archivo `data/legacy/inventario_ti_2025.xlsx` sobre la base de desarrollo, por medio de la API (el mismo camino que usa el asistente), aceptando las sugerencias del sistema:

| Concepto | Esperado (§11.2) | Obtenido |
|---|---:|---:|
| Filas leídas | 445 | **445** |
| Duplicadas descartadas | 9 | **9** |
| Importadas | 436 | **436** |
| Marcadas para revisión (serie incompleta) | 23 | **23** |
| Filas con errores | — | 0 |
| Activos en Itagüí / Rionegro / Bello / Envigado | 262 / — / — / — | 262 / 82 / 46 / 46 |
| Arrendados | 52 | 52 (verificado en CP-52 y E2E-01) |

Detalle del emparejamiento de responsables (253 nombres distintos en el archivo):

| Tipo | Cantidad |
|---|---:|
| Coincidencia exacta (se vincula sola) | 199 |
| Coincidencia aproximada | 49 |
| No encontrado (ex empleados) | 5 |

Activos con responsable después de confirmar: 278; sin responsable: 158 (impresoras, equipos de red, servidores y equipos de respaldo no tienen responsable personal).

Tiempos en el equipo de desarrollo: análisis (vista previa) 4,8 s; confirmación 5,0 s.

**Hallazgo:** de los 6 ex empleados del archivo, 5 aparecieron como «no encontrados», pero 1 se emparejó por aproximación con un colaborador activo (falla n.º 3). Tras la corrección, de las 49 coincidencias aproximadas 40 se preseleccionan y 9 quedan para elegir manualmente (8 abreviaturas legítimas de nombres y el ex empleado). Se prefirió pedir 8 confirmaciones manuales antes que arriesgar la asignación de un equipo a la persona equivocada.

Con la autorización del usuario, la base de desarrollo se reinició después de la corrección, para que la importación pueda repetirse desde el asistente. La versión corregida se verificó de extremo a extremo en E2E-01: 445 / 9 / 436 / 23.

### Medición de RNF-03

No aplica en este sprint (la hoja de vida y el escaneo son del Sprint 2).

### Dificultades técnicas y decisiones tomadas

1. **Node.js 26 en lugar de 22/24 LTS.** El equipo tiene Node 26, que pasa a LTS en octubre de 2026. El usuario decidió continuar con Node 26. El código no usa nada exclusivo de esa versión (`engines: >=22`) y es compatible con Node 24 LTS.
2. **PostgreSQL 18** (la especificación pide 16 o superior). `psql` no estaba en el PATH, así que `npm run db:setup` crea las bases con el paquete `pg` y no depende de `psql`.
3. **Prisma 7** (versión vigente): usa `prisma.config.ts` y el adaptador `@prisma/adapter-pg`, y genera el cliente en `backend/src/generated`. El adaptador emite un aviso de obsolescencia de `pg` («client.query() when the client is already executing a query»), que proviene de su propio código interno, no de SIGAT. No afecta el funcionamiento; se revisará al actualizar Prisma.
4. **Tablas creadas por adelantado.** La migración del Sprint 1 incluye `Proveedor`, `ContratoArrendamiento` y `LineaBase`, porque `Activo.contratoId` las referencia y §11.1 pide sembrar proveedores, contratos y líneas base. Su gestión (pantallas y API) llega en los sprints 4 y 5. Las demás entidades (movimientos, actas, mantenimientos, verificaciones, parámetros…) se agregarán en sus sprints con nuevas migraciones.
5. **Campo adicional `Usuario.debeCambiarContrasena`.** No figura en la Tabla 6, pero el criterio de aceptación de HU-02 (cambio obligatorio en el primer ingreso) lo requiere.
6. **Bloqueo de intentos de inicio de sesión en memoria**, por correo (no revela si la cuenta existe). Si el servidor se reinicia, los contadores vuelven a cero; es aceptable para una sola instancia.
7. **Estado inicial del activo:** si se registra con responsable queda ASIGNADO; si no, DISPONIBLE. Representa la situación existente al momento de la carga. Las asignaciones posteriores (Sprint 3) exigirán acta firmada.
8. **Campos no editables del activo:** código (inmutable), categoría (define el código), sede, responsable y estado. Estos tres últimos cambian solo mediante movimientos (Sprint 3), para conservar la trazabilidad.
9. **Serie normalizada:** se guarda en mayúsculas y sin espacios ni signos. Así «5cd-123 abcd» y «5CD123ABCD» se reconocen como la misma serie, tanto al registrar como al importar.
10. **Importación:** la serie incompleta se guarda vacía (el texto original queda en observaciones) y el activo se marca «Requiere revisión». Un responsable no vinculado deja el activo sin responsable y su nombre original en observaciones. El análisis se guarda en `storage/importaciones/` y la importación completa se ejecuta en una sola transacción: o se crean todos los activos o ninguno.
11. **No se permite desactivar** una sede con activos vigentes ni un colaborador con activos a cargo.
12. **Pruebas aisladas:** las pruebas usan solo `sigat_test`. Las E2E levantan su propia API (3100) y su propio frontend (5174), así que nunca tocan los datos de desarrollo.
13. **Script `generar-legacy.ts`** en `backend/scripts/` (y no en `scripts/` de la raíz), porque usa las dependencias del backend (exceljs, faker). El archivo generado queda en `data/legacy/` como indica §11.2.
14. **happy-dom en lugar de jsdom** para las pruebas del frontend (falla n.º 7). Es solo una herramienta de pruebas; no cambia el stack.

### Capturas de pantalla generadas (docs/capturas/)

Generadas automáticamente por las pruebas E2E:

| Archivo | Contenido |
|---|---|
| `importacion-1-analisis.png` | Asistente de importación, paso 2: análisis y responsables por confirmar |
| `importacion-2-reporte.png` | Asistente de importación, paso 3: reporte de migración |
| `listado-activos.png` | Listado de activos después de la importación |
| `registrar-activo.png` | Formulario de registro de activo |
| `detalle-activo.png` | Consulta de un activo recién registrado |
| `colaboradores.png` | Catálogo de colaboradores |
| `usuarios-contrasena-temporal.png` | Creación de usuario con contraseña temporal |
| `login-error.png` | Inicio de sesión con credenciales inválidas |

Pendientes para sprints siguientes (§13): tablero, hoja de vida en escritorio y celular, escáner, firma y PDF del acta, hoja de etiquetas QR, verificación, conciliación, mantenimientos, correo de alertas, contrato con equipos arrendados y bitácora.
