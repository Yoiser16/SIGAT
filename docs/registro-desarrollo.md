# Registro de desarrollo — SIGAT

Bitácora del avance por sprint, con métricas reales para el informe de la Práctica Empresarial (§13 de la especificación). Las cifras se registran tal como ocurrieron, incluidos los fallos.

## Resumen general

| Sprint | HU planeadas | HU terminadas | Fecha de cierre | Estado |
|---|---:|---:|---|---|
| 1. Base del sistema, roles, registro de activos y migración | 9 | 9 | 25/09/2026 | Terminado y aprobado |
| 2. Etiquetas QR, escaneo, hoja de vida y verificación | 8 | 8 | 25/09/2026 | Terminado y aprobado |
| 3. Asignaciones, traslados, actas y bajas | 8 | 8 | 25/09/2026 | Terminado y aprobado |
| 4. Mantenimientos, alertas y arrendamientos | 7 | 7 | 25/09/2026 | Terminado y aprobado |
| 5. Indicadores, reportes, bitácora y configuración | 7 | 7 | 26/09/2026 | Terminado y aprobado (27/09/2026) |
| **Total** | **39** | **39** | | |

---

## Sprint 1 — Base del sistema, roles, registro de activos y migración

**Fecha:** 25/09/2026 (inicio y cierre). **Aprobado** por el usuario el mismo día.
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

---

## Sprint 2 — Etiquetas QR, escaneo, hoja de vida y verificación

**Fecha:** 25/09/2026 (inicio y cierre). **Mismo entorno** del Sprint 1.

### Historias de usuario

| HU | RF | Descripción | Estado | Evidencia (código) | Casos de prueba |
|---|---|---|---|---|---|
| HU-10 | RF-03 | Código único e inmutable `ALT-XXX-0000` | Terminada | `activos.servicio.ts` (`reservarCodigos`), trigger `activo_codigo_inmutable` en la migración `20260925162840_sprint2_verificacion_parametros` | CP-63, CP-64 (y CP-29, CP-33 del Sprint 1) |
| HU-11 | RF-03 | Etiquetas QR en PDF de 50 × 25 mm, 30 por hoja carta, por activo o por lote | Terminada | `shared/qr.ts`, `activos/etiquetas.servicio.ts`, `etiquetas.rutas.ts`; selección e impresión en `pages/admin/Activos.tsx` y `ActivoDetalle.tsx` | CP-65 a CP-68, E2E-05 |
| HU-12 | RF-04 | Escaneo con la cámara del celular | Terminada | `components/Escaner.tsx` (html5-qrcode, cámara trasera, linterna), `pages/campo/Escanear.tsx` | CP-82, E2E-09 |
| HU-13 | RF-04 | Código digitado a mano | Terminada | `lib/codigo.ts`, `GET /activos/codigo/:codigo` | CP-69, CP-83, E2E-07 |
| HU-14 | RF-04 | Hoja de vida completa tras escanear, en menos de 2 s | Terminada | `activos/hoja-de-vida.servicio.ts`, `components/VistaHojaDeVida.tsx`, `pages/campo/HojaDeVidaMovil.tsx`, `pages/RedireccionEtiqueta.tsx` (`/a/{codigo}`) | CP-70 a CP-72, CP-81, CP-84, E2E-06, E2E-07, E2E-09 |
| HU-15 | RNF-02 | PWA instalable y uso con una mano | Terminada | `vite.config.ts` (vite-plugin-pwa), íconos en `frontend/public/`, `pages/campo/*` | E2E-07 |
| HU-16 | RF-07 | Abrir sesión de verificación por sede y registrar lecturas escaneando | Terminada | `modules/verificacion/*`, `pages/admin/Verificaciones.tsx`, `pages/campo/VerificacionCampo.tsx` | CP-75 a CP-78, E2E-08 |
| HU-17 | RF-07 | Cerrar la sesión y ver la conciliación | Terminada | `verificacion/conciliacion.ts` (`calcularConciliacion`), `pages/admin/VerificacionDetalle.tsx` | CP-73, CP-74, CP-79, CP-80, E2E-08 |

**Planeadas: 8 · Terminadas: 8.**

### Pruebas

| Métrica | Valor |
|---|---:|
| Casos nuevos diseñados | 28 (20 backend, 3 frontend, 5 extremo a extremo) |
| Aprobados en la 1.ª ejecución | 25 (89,3 %) |
| Fallidos en la 1.ª ejecución | 3 (10,7 %): E2E-07, E2E-08 y E2E-09 (esta no llegó a ejecutarse) |
| Casos acumulados al cierre (sprints 1 y 2) | 94, todos aprobados |
| Ejecuciones completas del backend en el sprint | 3 (1.ª: 73/73; 2.ª: 72/73 por CP-18; 3.ª: 73/73) |
| Ejecuciones de la suite E2E completa en el sprint | 9, dos de ellas no llegaron a arrancar (ver tabla siguiente) |

Historia de la suite E2E (9 flujos: 4 del Sprint 1 + 5 del Sprint 2):

| Ejecución | Resultado | Qué pasó |
|---|---|---|
| 1 | 6 aprobados, 2 fallidos, 1 sin ejecutar | E2E-07: el botón «Ver» coincidía con «Volver» (prueba). E2E-08: lectura sin respuesta en pantalla (causa no confirmada). E2E-09 dependía de las anteriores |
| 2 | No arrancó | Modifiqué `backend/package.json` justo cuando arrancaba el servidor de la API (error mío, sin relación con la aplicación) |
| 3 | 7 aprobados, 1 fallido, 1 sin ejecutar | E2E-07 agotó el tiempo: recargaba la página completa en cada medición con red y CPU limitadas (diseño de la prueba) |
| 4 | 7 aprobados, 1 fallido, 1 sin ejecutar | E2E-07 midió **de verdad** y no cumplió: con red 4G + CPU 4×, máximo 6,2 s. Se diagnosticó y optimizó (ver RNF-03) |
| 5 | 9/9 aprobados | Primera ejecución completa en verde |
| 6 | No arrancó | La compilación del frontend superó los 4 min de espera con el equipo muy cargado |
| 7 | 6 aprobados, 2 fallidos, 1 sin ejecutar | E2E-01: primer inicio de sesión lento (7,6 s) con el equipo cargado. E2E-06 falló en cadena (dependía de los datos de E2E-01) |
| 8 | 8 aprobados, 1 fallido | E2E-09: la cámara no arrancó en 20 s (intermitente; aislada pasó 3 de 3) |
| 9 | **9/9 aprobados (5,0 min)** | Ejecución final del sprint |

### Fallas encontradas y cómo se corrigieron

| # | Dónde se detectó | Tipo | Falla | Corrección |
|---|---|---|---|---|
| 1 | E2E-07 (4.ª ejecución) | Rendimiento de la aplicación | Con red Fast 4G y la CPU 4× más lenta, la hoja de vida tardó hasta 6,2 s (mediana 3,3 s). Se midió por separado la red y la CPU: la red sola daba 0,3–0,5 s; el tiempo se perdía **antes** de enviar la solicitud (cambio de pantalla) y **después** (dibujado) | (a) **Precarga:** la solicitud de la hoja de vida sale en el mismo instante en que se lee el código, en paralelo con el cambio de pantalla (`useAbrirHojaDeVida`). (b) El formateador de fechas se crea una sola vez. (c) Carga diferida del escáner (−101 KB) y de cada pantalla: el paquete inicial bajó de 199 KB a 78 KB comprimidos |
| 2 | E2E-09 (8.ª ejecución) | Aplicación (robustez) | Si la cámara nunca responde (permiso sin contestar, cámara ocupada o equipo lento), el escáner mostraba «Iniciando la cámara…» indefinidamente, sin salida | A los 12 s se muestra un mensaje claro con el botón «Reintentar» (y el campo para digitar el código sigue disponible). La espera por un escáner anterior tiene un tope de 2,5 s |
| 3 | E2E-08 (1.ª ejecución) | Sin confirmar | La lectura digitada en el celular respondió 201 en el servidor, pero la pantalla quedó como si esperara la respuesta | No se pudo reproducir de forma aislada (pasó sola y en las ejecuciones siguientes). En esa corrida, E2E-07 había fallado dejando abierto un contexto de celular con un escáner esperando la cámara. Se aseguró el cierre de los contextos después de cada prueba. **Queda como riesgo a observar en la prueba piloto** |
| 4 | Revisión de la documentación | Documentación | Un comando de bash interpretó las comillas invertidas de un texto: dañó dos secciones del manual técnico y ejecutó `npm run iconos` (regeneró los mismos íconos, sin daño) | Se reescribieron las secciones. Regla nueva en `CLAUDE.md`: los textos con comillas invertidas se escriben con la herramienta de archivos, no con comandos |
| 5 | CP-18 | Prueba | Dependía del orden de ejecución (contaba exactamente 7 áreas en Itagüí) | Verifica las áreas de la semilla por nombre |
| 6 | E2E-01, E2E-06, E2E-07 | Prueba | Espera del inicio de sesión demasiado corta con el equipo cargado; datos compartidos entre pruebas; botón buscado por texto parcial; mediciones que recargaban la página | Espera de 45 s; datos propios en cada prueba; búsqueda exacta; «Escanear otro» como en el uso real |
| 7 | Pruebas del frontend | Infraestructura | Un archivo de pruebas volvió a no arrancar en 60 s (límite fijo de Vitest) con el equipo cargado | Todos los archivos comparten un solo proceso (`isolate: false`): el entorno se carga una vez |

| 8 | Revisión del usuario (prueba manual) | Aplicación (usabilidad) | En una sesión abierta por el administrador sin participantes, una técnica solo veía «Volver»: no podía unirse, escanear ni cerrar (el servidor lo permitía, pero la pantalla no ofrecía cómo). Además, el «índice de discrepancia (parcial)» de 89,13 % en plena lectura parecía alarmante, porque todo lo no leído aún contaba como faltante; y decía «1 participantes» | Botones **Unirme a esta verificación** (para quien tiene permiso y no participa) y **Agregar participantes** (para quien participa). Mientras la sesión está abierta se muestra el **avance de lectura** y «Por encontrar»; el índice aparece al cerrar, como indica §5.7. Singular y plural correctos. Prueba nueva CP-85 |

Por tipo: 3 fallas de la aplicación (rendimiento, robustez del escáner y usabilidad de la verificación), 1 sin confirmar, 1 de documentación, 2 de pruebas y 1 de infraestructura.

### Medición de RNF-03

**Criterio (§7):** la hoja de vida se muestra en menos de 2 s tras el escaneo con red 4G, medido con el perfil «Fast 4G» de Chrome DevTools.

**Método:** prueba E2E-07 sobre la compilación de producción (`vite build` + `preview`), con un Pixel 7 emulado en Chromium. Red «Fast 4G»: latencia 165 ms, 8,1 Mbps de bajada y 1,35 Mbps de subida. En la pantalla del escáner se envía el código, igual que al leerlo con la cámara, y se cronometra con el reloj de la propia página, desde el envío hasta que el título de la hoja de vida está en pantalla. Son 10 lecturas de activos distintos. El reloj de Playwright se descartó porque suma su propia demora: hasta 1 s adicional con la CPU limitada. Además, se hizo una prueba de esfuerzo con el procesador 4× más lento, que simula un celular de gama media, y se midió la apertura en frío desde la cámara nativa del celular (`/a/{código}`).

**Resultados:**

| Medición | Condición | Mediana | Máximo | Cumple < 2 s |
|---|---|---:|---:|:-:|
| Servidor (CP-72, 20 consultas) | Sin red de por medio | 70 ms (promedio) | 116 ms | Sí |
| **Tras escanear (criterio de RNF-03)** | **Fast 4G** | **210 ms** | **596 ms** | **Sí** |
| Tras escanear (esfuerzo) | Fast 4G + CPU 4× | 253 ms | 367 ms | Sí |
| Apertura en frío desde `/a/{código}` | Fast 4G + CPU 4× | 1.518 ms (una medición) | — | Sí |

**Mediciones anteriores, que también se reportan:** antes de las optimizaciones, con Fast 4G + CPU 4×, la mediana fue de 3,3 s y el máximo de 6,2 s. Después de las optimizaciones, pero con el equipo cargado (otra aplicación usaba la cámara y otros procesos), la mediana fue de 2,7 s, el máximo de 4,3 s y la apertura en frío de 15,2 s; en esa misma corrida, la red 4G sola dio un máximo de 490 ms. Conclusión: RNF-03 se cumple con amplitud con el criterio definido. En celulares de gama baja o con muchas aplicaciones abiertas el tiempo puede acercarse a 2 s o superarlo, así que **se recomienda cronometrarlo en los celulares reales durante la prueba piloto**.

### Dificultades técnicas y decisiones tomadas

1. **Tabla de apoyo `EsperadoVerificacion`** (no está en la Tabla 6): guarda la lista de activos esperados congelada al abrir una sesión, como exige §5.7. La relación N:M de participantes la crea Prisma (`_ParticipantesVerificacion`).
2. **Tabla `Parametro` adelantada** (su pantalla es la HU-39, Sprint 5): hoy guarda la URL pública y los márgenes de las etiquetas. Se consulta o cambia con `npm run parametro`.
3. **Clasificación de lecturas:** un activo de la sede que no estaba en la lista esperada (por ejemplo, llegó en tránsito después de abrir) se registra como ENCONTRADO con una nota, pero no cuenta para el índice. Así el índice siempre se calcula sobre la lista congelada.
4. **Solo los participantes** registran lecturas y cierran la sesión. Quien la abre queda como participante. Solo se permite una sesión abierta por sede.
5. **La hoja de vida acepta el id o el código** (`/activos/{id|código}/hoja-de-vida`), para abrirla en una sola solicitud tras escanear. También se documenta en OpenAPI.
6. **La ruta `/a/{código}`** redirige a la versión de campo en celulares y a la de escritorio en computadores. En el celular, el inicio de sesión lleva a `/campo`.
7. **PWA:** la interfaz queda en caché y los datos siempre van al servidor; no hay modo sin conexión (§15, fuera de alcance).
8. **Íconos PNG generados con Playwright** a partir del SVG (`npm run iconos -w frontend`), para no instalar librerías de imágenes, que con esta red tardarían mucho.
9. **Pruebas E2E sobre la compilación de producción** (`vite build` + `preview`), para medir el rendimiento real y probar el service worker. El proyecto `camara` simula la cámara con un video MJPEG de un QR real, así que el escáner decodifica una etiqueta de verdad.
10. **Probar desde el celular** (README §7): túnel `cloudflared` (recomendado) o certificado `mkcert` con `npm run dev:celular`.
11. **Captura de la hoja de etiquetas:** el PDF real queda en `docs/capturas/hoja-etiquetas-qr.pdf`. El navegador de pruebas no puede convertir un PDF en imagen, así que la imagen para el informe debe tomarse abriendo ese PDF.

### Capturas generadas (docs/capturas/)

| Archivo | Contenido |
|---|---|
| `hoja-etiquetas-qr.pdf` | Hoja carta real con 30 etiquetas QR (tomar la imagen para el informe al abrirla) |
| `listado-activos-etiquetas.png` | Listado de activos con la barra de impresión de etiquetas |
| `hoja-de-vida-escritorio.png` | Hoja de vida en el escritorio |
| `hoja-de-vida-celular.png` | Hoja de vida en el celular |
| `campo-inicio-celular.png` | Inicio de campo (PWA) en el celular |
| `escaner-celular.png` | Escáner con la cámara (simulada) |
| `verificacion-en-curso-celular.png` | Sesión de verificación en curso en el celular |
| `verificacion-conciliacion.png` | Resultado y conciliación de la verificación |

---

## Sprint 3 — Asignaciones, traslados, actas y bajas

**Fecha:** 25/09/2026 (inicio y cierre). **Mismo entorno** de los sprints anteriores.

### Historias de usuario

| HU | RF | Descripción | Estado | Evidencia (código) | Casos de prueba |
|---|---|---|---|---|---|
| HU-18 | RF-05 | Asignar un activo disponible a un colaborador | Terminada | `modules/movimientos/movimientos.servicio.ts` (`registrarAsignacion`), `components/AccionesActivo.tsx` | CP-86, CP-87, CP-89, CP-95, CP-96, E2E-10 |
| HU-19 | RF-05 | Firma del acta en pantalla | Terminada | `components/PanelFirma.tsx` (signature_pad), `pages/FirmarActa.tsx`, `POST /actas/{movimientoId}/firmar` | CP-86, CP-88, E2E-10, E2E-11 |
| HU-20 | RF-05 | Acta en PDF archivada y descargable desde la hoja de vida | Terminada | `movimientos/acta.pdf.ts`, `shared/storage.ts`, `GET /actas/{id}/pdf`, secuencia `acta_numero_seq` | CP-86, CP-90, CP-95, E2E-10 |
| HU-21 | RF-05 | Devolución con estado y acta firmada | Terminada | `registrarDevolucion` | CP-91 |
| HU-22 | RF-06 | Iniciar traslado (activo en tránsito) | Terminada | `iniciarTraslado` | CP-92, CP-93, E2E-11 |
| HU-23 | RF-06 | Confirmar la recepción con acta firmada | Terminada | `registrarRecepcion`, `trasladosPendientes`, `pages/campo/TrasladosPorRecibir.tsx` | CP-92, E2E-11 |
| HU-24 | RF-05 | Historial de movimientos y actas por activo y por colaborador | Terminada | `GET /movimientos`, `pages/admin/Movimientos.tsx`, `ColaboradorDetalle.tsx`, hoja de vida | CP-94, CP-100, E2E-10 |
| HU-25 | RF-02 | Solicitar la baja; aprobar o rechazar | Terminada | `movimientos/bajas.rutas.ts`, `pages/admin/Bajas.tsx` | CP-97, CP-98, CP-99, E2E-12 |

**Planeadas: 8 · Terminadas: 8.** Acumulado: 25 de 39 HU.

### Pruebas

| Métrica | Valor |
|---|---:|
| Casos nuevos diseñados | 18 (14 backend, 1 frontend, 3 extremo a extremo) |
| Aprobados en la 1.ª ejecución | 17 (94,4 %) |
| Fallidos en la 1.ª ejecución | 1 (5,6 %): E2E-11 |
| Casos acumulados al cierre (sprints 1 a 3) | 112, todos aprobados |

### Fallas encontradas y cómo se corrigieron

| # | Dónde se detectó | Tipo | Falla | Corrección |
|---|---|---|---|---|
| 1 | Tras crear la migración | Herramienta | `prisma migrate dev` aplicó la migración pero no regeneró el cliente de Prisma: TypeScript no reconocía las tablas nuevas | Se ejecutó `npx prisma generate`. Queda como paso a recordar en `CLAUDE.md` |
| 2 | E2E-11 | Prueba | La firma en el celular no se registraba. Primero se supuso (sin razón) que el problema eran los eventos de mouse en un celular emulado y se cambiaron por eventos táctiles; siguió fallando. La captura mostró la causa: el recuadro de firma estaba fuera de la pantalla | La prueba desplaza el recuadro a la vista antes de firmar, como lo haría la persona. Se conservaron los eventos táctiles, porque imitan mejor el uso real |
| 3 | Reintentos de E2E-11 | Infraestructura | Un reintento no arrancó (el servidor de pruebas tardó más de 2 min) y otro encontró a PostgreSQL sin responder por unos momentos | Se verificó que el servicio estuviera activo y se repitió; no volvió a ocurrir |

No se encontraron fallas en la aplicación durante el sprint: los 14 casos del backend y los flujos E2E de asignación y bajas pasaron a la primera.

### Dificultades técnicas y decisiones tomadas

1. **Firma pendiente sin cambiar el modelo de datos.** Un movimiento que exige acta queda «pendiente de firma» mientras no tenga acta y sea el último del activo. Si se abandona y luego se registra otro, queda como «reemplazado (sin firmar)». Así no hubo que agregar campos a la Tabla 6 ni editar movimientos, que §5.3 prohíbe.
2. **Movimientos y actas inmutables en la base:** triggers `movimiento_inmutable` y `acta_inmutable`, además de la ausencia de rutas para editar o borrar.
3. **Número de acta** `ACT-AAAA-NNNNN` tomado de una secuencia de PostgreSQL: único aunque se firmen varias actas a la vez (CP-90). La secuencia es global (no se reinicia cada año).
4. **Archivos:** la firma (PNG) y el acta (PDF) se guardan en `storage/firmas/` y `storage/actas/`. Si la transacción falla, se borran para no dejar archivos huérfanos. El servidor valida que la firma sea un PNG real y no esté vacía.
5. **Quién firma:** en la asignación, quien recibe; en la devolución, quien devuelve; en la recepción de un traslado, quien recibe en la sede destino. El nombre y el documento se prellenan, pero se pueden corregir.
6. **Reglas de estado (§5.2):** solo se asigna a colaboradores de la misma sede del activo (si es de otra, primero se traslada). Un activo asignado debe devolverse antes de trasladarse, y la pantalla ofrece hacerlo en el mismo flujo. La recepción deja el activo disponible en la sede destino, sin área ni responsable.
7. **Bajas:** en pérdida o hurto de un activo asignado se registra una devolución automática, sin acta y con una observación. El motivo «devolución al proveedor» no se acepta como baja, porque ese flujo pertenece a los contratos de arrendamiento (HU-32, Sprint 4). Quien solicita la baja puede ser el mismo coordinador que la aprueba, porque la especificación no lo prohíbe.
8. **Historial por colaborador:** incluye los movimientos donde la persona recibe o devuelve. Se accede desde el nombre del colaborador en el catálogo.

### Capturas generadas (docs/capturas/)

| Archivo | Contenido |
|---|---|
| `firma-acta-escritorio.png` | Firma del acta de asignación en el computador |
| `firma-acta-celular.png` | Firma del acta de recepción en el celular |
| `acta-ejemplo.pdf` | PDF real de un acta firmada |
| `hoja-de-vida-con-acta.png` | Hoja de vida con el movimiento y el enlace al acta |
| `colaborador-historial.png` | Activos a cargo e historial de un colaborador |
| `traslados-por-recibir.png` | Traslados pendientes de recepción |
| `bajas-pendientes.png` | Solicitudes de baja pendientes (vista del coordinador) |

---

## Sprint 4 — Mantenimientos, alertas y arrendamientos

**Fecha:** 25/09/2026 (inicio y cierre). **Mismo entorno** de los sprints anteriores. Dependencias nuevas: `nodemailer` 10 y `node-cron` 4 (backend). Migración `sprint4_mantenimientos_arrendamiento_alertas` (aditiva: no borra datos de la base `sigat`).

### Historias de usuario

| HU | RF | Descripción | Estado | Evidencia (código) | Casos de prueba |
|---|---|---|---|---|---|
| HU-26 | RF-08 | Programación automática de preventivos según la frecuencia de la categoría | Terminada | `modules/mantenimientos/mantenimientos.servicio.ts` (`programarPreventivosFaltantes`, `ejecutarMantenimiento`); se llama al crear o importar activos, al iniciar el servidor y en la revisión diaria | CP-101, CP-102, E2E-13 |
| HU-27 | RF-08 | Registrar la ejecución de un preventivo o correctivo con diagnóstico, actividades y costo | Terminada | `POST /mantenimientos`, `POST /mantenimientos/{id}/ejecutar`, `components/FormulariosMantenimiento.tsx`, botones en `AccionesActivo.tsx` | CP-102, CP-103, CP-104, E2E-13 |
| HU-28 | RF-08 | Ver mantenimientos próximos, vencidos y ejecutados | Terminada | `GET /mantenimientos?vista=…`, `pages/admin/Mantenimientos.tsx`, `lib/mantenimientos.ts`, sección en la hoja de vida | CP-105, CP-111, E2E-13 |
| HU-29 | RF-09 | Correo diario con mantenimientos, garantías, contratos y traslados, y notificaciones | Terminada | `mantenimientos/alertas.servicio.ts` (node-cron 07:00 America/Bogota), `correo.ts` (nodemailer; respaldo .eml), `alertas.rutas.ts`, `components/Notificaciones.tsx` | CP-106, CP-107, E2E-14 |
| HU-30 | RF-10 | Administrar proveedores | Terminada | `modules/contratos/proveedores.rutas.ts`, `pages/admin/Proveedores.tsx` | CP-108, E2E-15 |
| HU-31 | RF-10 | Contratos de arrendamiento y recepción documentada de cada equipo | Terminada | `modules/contratos/contratos.rutas.ts`, `pages/admin/Contratos.tsx`, `ContratoDetalle.tsx` | CP-109, E2E-15 |
| HU-32 | RF-10 | Devolución de equipos arrendados al proveedor con su estado documentado | Terminada | `POST /contratos/{id}/devoluciones` (DISPONIBLE → DEVUELTO_PROVEEDOR) | CP-110, E2E-15 |

**Planeadas: 7 · Terminadas: 7.** Acumulado: 32 de 39 HU.

### Pruebas

| Métrica | Valor |
|---|---:|
| Casos nuevos diseñados | 14 (10 backend, 1 frontend, 3 extremo a extremo) |
| Aprobados en la 1.ª ejecución | 13 (92,9 %) |
| Fallidos en la 1.ª ejecución | 1 (7,1 %): CP-106 |
| Casos acumulados al cierre (sprints 1 a 4) | 126: backend 98, frontend 13, E2E 15/15 aprobados |

### Fallas encontradas y cómo se corrigieron

| # | Dónde se detectó | Tipo | Falla | Corrección |
|---|---|---|---|---|
| 1 | CP-106 | Prueba | La prueba buscaba el texto «Subject: SIGAT» en el correo guardado, pero el asunto lleva el carácter «·» y nodemailer lo codifica en UTF-8 (`=?UTF-8?Q?…?=`). El correo era correcto | La prueba verifica que exista el encabezado `Subject` y el contenido HTML, y busca el número del contrato después de quitar los cortes de línea del formato *quoted-printable* |
| 2 | Al documentar la API | Herramienta | Un script generado con *heredoc* en bash no se pudo ejecutar (bash interpretó parte del texto) | Los endpoints del sprint se documentaron en un archivo aparte, `shared/openapi-sprint4.ts`, que se integra al documento OpenAPI |
| 3 | Regresión, E2E-08 (Sprint 2) | **Aplicación** | En la verificación desde el celular, la tarjeta del resultado no aparecía. La traza mostró que el servidor respondía en 32 ms, pero la página quedaba **congelada unos 18 s** (sin ningún fotograma) al iniciar el sonido y la vibración de confirmación, antes de dibujar el resultado. Solo ocurría con el equipo cargado y después de toda la batería de pruebas; aislada, la prueba pasaba | `avisar()` (`lib/dispositivo.ts`) ahora emite el sonido **después de pintar** el resultado. La persona ve la tarjeta de inmediato aunque el audio tarde en iniciar, lo que también beneficia a celulares lentos |
| 4 | Regresión, E2E-01 (Sprint 1) | Prueba / infraestructura | El análisis del archivo heredado tardó más de los 15 s que esperaba la prueba (6,5 s de servidor, más el dibujo de 54 listas de responsables con 280 colaboradores), con Windows Defender y poca memoria libre | Esa espera se amplió a 45 s (el paso siguiente de la misma prueba ya tenía 60 s). La pantalla no cambió en este sprint |
| 5 | Ejecuciones E2E completas | Infraestructura | Dos corridas no arrancaron: el servidor de pruebas no respondió en 120 s. Otra se interrumpió al reiniciarse la sesión de trabajo | El límite de arranque de los servidores de prueba pasó a 300 s. Se verificó que no quedaran procesos `node` huérfanos |

Los flujos E2E nuevos de mantenimiento, alertas y arrendamiento pasaron a la primera. La regresión encontró un defecto real de la aplicación, de un sprint anterior, que solo aparece con el equipo cargado (falla 3). Se corrigió. La batería completa final: **15 de 15 E2E aprobadas** (9,0 min).

### Dificultades técnicas y decisiones tomadas

1. **Primer preventivo desde la fecha de registro en SIGAT** (§5.5 dice «fecha de compra/registro»). Con la fecha de compra, casi todo el inventario heredado (equipos de 2019 a 2025) aparecería vencido el primer día y las alertas perderían utilidad. Los siguientes se calculan desde la ejecución del anterior.
2. **Siempre hay un preventivo programado por activo vigente.** `programarPreventivosFaltantes()` es idempotente: corre al registrar o importar activos, al iniciar el servidor (así la base `sigat` que ya tenía los 436 activos importados recibió sus preventivos sin reiniciarla) y en la revisión diaria. Al devolver un equipo al proveedor se cancelan sus preventivos pendientes.
3. **«A tiempo»** se calcula al consultar (`fechaEjecucion ≤ fechaProgramada + TOLERANCIA_MANTENIMIENTO_DIAS`), no se guarda: si el administrador cambia la tolerancia, el indicador se recalcula. Solo aplica a preventivos.
4. **Correctivos:** al reportar una falla se puede enviar el equipo a mantenimiento (queda EN_MANTENIMIENTO). Al registrar la ejecución vuelve a ASIGNADO si tiene responsable o a DISPONIBLE si no (§5.2). No se permite un segundo preventivo programado por activo ni ejecutar dos veces el mismo mantenimiento (409).
5. **Correo:** SMTP configurable en `.env` (por defecto Mailpit en `localhost:1025`, sin Docker). Si el servidor de correo no responde, el correo **no se pierde**: se guarda como `storage/correos/*.eml` y la pantalla lo informa. Las pruebas usan `SMTP_DESACTIVADO=true` para no depender de un servidor.
6. **Revisión manual solo para ADMIN** con el permiso `parametros:editar` de la Tabla 7 (configuración del sistema), sin inventar un permiso nuevo. Cada revisión queda en la bitácora (`RevisionAlertas`, origen «manual» o «tarea programada 07:00»).
7. **Notificaciones** para los usuarios cuyos correos están en `DESTINATARIOS_ALERTAS`. Marcar una notificación como leída no se registra en la bitácora: es un estado personal de la interfaz, no un dato del negocio.
8. **Asociación de equipos a contratos:** desde el Sprint 1 el contrato no se edita en el activo. En el Sprint 4 la **recepción documentada** asocia el equipo arrendado a su contrato; solo se aceptan equipos marcados como arrendados.
9. **Devolución al proveedor** exige el equipo DISPONIBLE (§5.2): si está asignado, primero se registra la devolución del colaborador con su acta. Queda DEVUELTO_PROVEEDOR (evento ELIMINAR_LOGICO) y conserva su historia.
10. **Fotos** de recepción y devolución (opcionales, hasta 3 de 5 MB, JPG/PNG/WebP) en `storage/arrendamiento/`, servidas solo con sesión.
11. **Parámetros nuevos** (tabla `Parametro`): `TOLERANCIA_MANTENIMIENTO_DIAS` (3), `ALERTA_MANTENIMIENTO_DIAS` (7), `ALERTA_GARANTIA_DIAS` (30), `ALERTA_CONTRATO_DIAS` (30), `ALERTA_TRANSITO_DIAS` (3) y `DESTINATARIOS_ALERTAS`. Se cambian con `npm run parametro`; la pantalla de parámetros es la HU-39 (Sprint 5).
12. **`seed:demo`** ahora agrega historia de mantenimientos determinista: preventivos ejecutados (alrededor de la mitad fuera de tiempo, como en el diagnóstico), algunos vencidos para ver las alertas y unos pocos correctivos.

### Capturas generadas (docs/capturas/)

| Archivo | Contenido |
|---|---|
| `mantenimiento-registrar.png` | Registro de la ejecución de un correctivo desde la hoja de vida |
| `mantenimientos.png` | Pantalla de mantenimientos con indicadores y vistas |
| `alertas-revision.png` | Resultado de «Ejecutar revisión de alertas ahora» |
| `notificaciones.png` | Campana de notificaciones del coordinador |
| `contrato-detalle.png` | Contrato con sus equipos, recepción documentada y acciones |

---

## Sprint 5 — Indicadores, reportes, bitácora y configuración

**Fecha:** 26/09/2026 (inicio y cierre). **Mismo entorno** de los sprints anteriores. Dependencia nueva: `recharts` 3 (frontend). **Sin migraciones nuevas**: los indicadores se calculan con las tablas existentes y las líneas base y los parámetros ya tenían sus tablas.

### Historias de usuario

| HU | RF | Descripción | Estado | Evidencia (código) | Casos de prueba |
|---|---|---|---|---|---|
| HU-33 | RF-11 | Tablero con los indicadores comparados con la línea base | Terminada | `modules/indicadores/indicadores.servicio.ts`, `GET /indicadores`, `pages/admin/Tablero.tsx` (recharts), `lib/indicadores.ts` | CP-112, CP-113, CP-120, E2E-16 |
| HU-34 | RF-11 | Registrar y editar los valores de línea base | Terminada | `GET/PUT /lineas-base`, sección «Líneas base» en `pages/admin/Parametros.tsx` | CP-114, E2E-16 |
| HU-35 | RF-12 | Exportar el inventario a Excel y CSV con los filtros aplicados | Terminada | `indicadores/exportar.rutas.ts`, `indicadores/tabla.ts`, `components/BotonesExportar.tsx` | CP-115, E2E-17 |
| HU-36 | RF-12 | Exportar movimientos y mantenimientos a Excel y CSV | Terminada | `GET /exportar/movimientos`, `GET /exportar/mantenimientos` | CP-116, E2E-17 |
| HU-37 | RF-13 | Consultar la bitácora con filtros | Terminada | `auditoria/auditoria.rutas.ts`, `pages/admin/Bitacora.tsx` | CP-118, E2E-17 |
| HU-38 | RF-07, RF-12 | Exportar el resultado de una verificación a PDF y Excel | Terminada | `verificacion/reporte.ts` (pdfkit y exceljs), `GET /verificaciones/{id}/reporte` | CP-117, E2E-18 |
| HU-39 | RF-09 | Configurar parámetros (tolerancia, anticipación de alertas, destinatarios, URL pública) | Terminada | `shared/parametros.ts` (validación por parámetro), `mantenimientos/parametros.rutas.ts`, `pages/admin/Parametros.tsx` | CP-119, E2E-18 |

Además: **RNF-04** (respaldo y restauración: `npm run respaldo` y `npm run restaurar`) y la **búsqueda global** de la barra superior (§8).

**Planeadas: 7 · Terminadas: 7.** **Total del proyecto: 39 de 39 HU.**

### Pruebas

| Métrica | Valor |
|---|---:|
| Casos nuevos diseñados | 13 (8 backend, 2 frontend, 3 extremo a extremo) |
| Aprobados en la 1.ª ejecución | 12 (92,3 %) |
| Fallidos en la 1.ª ejecución | 1 (7,7 %): E2E-18 |
| Casos acumulados al cierre (sprints 1 a 5) | 139: backend 106, frontend 15, E2E 18, todos aprobados |

### Fallas encontradas y cómo se corrigieron

| # | Dónde se detectó | Tipo | Falla | Corrección |
|---|---|---|---|---|
| 1 | E2E-18 | Prueba | La búsqueda global tomaba «el primer activo» de la base, pero al ejecutar el archivo solo no había activos (los carga la importación del Sprint 1) | La prueba crea su propio activo antes de buscarlo |
| 2 | Regresión, CP-15 (Sprint 1) | **Diseño** | Para la bitácora se había creado un permiso nuevo (`auditoria:ver`, solo coordinador y administrador). CP-15 verifica que la matriz de permisos sea **exactamente** la Tabla 7 del informe y falló: agregar un permiso es cambiar la Tabla 7, algo que las reglas del proyecto prohíben sin consultar | Se quitó el permiso nuevo. La bitácora usa el permiso existente «Consultar tablero y reportes» (`tablero:ver`, todos los roles), porque es un reporte de solo lectura. CP-118 se ajustó a esa regla: todos los roles la leen y no existe ninguna ruta para editarla o borrarla |
| 3 | Revisión de tipos | Prueba | El analizador binario de Supertest en `exportaciones.test.ts` tenía un tipo incorrecto (Vitest no revisa tipos, por eso la prueba pasaba) | Se usó el tipo `Response` de Supertest, igual que en las pruebas de etiquetas |
| 4 | ESLint | Código | Prettier movió un comentario `eslint-disable-line` y quedó sin efecto | Se cambió por `eslint-disable-next-line` con la explicación |
| 6 | Revisión del usuario (captura de la bitácora) | Interfaz | El detalle de cada evento se mostraba como JSON técnico (`"correoEnviado": false`), la entidad con su nombre interno (`RevisionAlertas`), la IP local como `::1` y los filtros de exportación con identificadores internos | Tabla «Dato / Antes / Después» en español (`lib/bitacora.ts`, caso CP-121): nombres de entidades y campos legibles, Sí/No, fechas, estados; «Este equipo» para la IP local. Las exportaciones guardan los filtros con nombres (sede, categoría…) y el formato como «Excel», «CSV» o «PDF» |
| 5 | Revisión visual de la captura del tablero | Interfaz | Las barras no mostraban su valor: recharts dibuja las etiquetas al terminar la animación y la captura se tomó antes. Un indicador sin dato actual no lo explicaba | Se desactivó la animación de los gráficos (las etiquetas aparecen de inmediato) y se agregó la nota «Sin dato actual en el periodo: …». La batería E2E completa se repitió: 18/18 (5,7 min) |

No se encontraron fallas de la aplicación: los 8 casos del backend y el caso del frontend pasaron a la primera. La batería completa final pasó entera: backend 106/106, frontend 14/14 y E2E 18/18 (4,1 min).

### Dificultades técnicas y decisiones tomadas

1. **Indicadores sin tablas nuevas:** se calculan al consultar. Índice de discrepancia y horas-técnico salen de la **última sesión cerrada** de la sede en el periodo. Sin sede, se suma la última sesión de cada sede: un ciclo de verificación de toda la empresa, igual que la línea base (216 horas-técnico).
2. **Preventivos a tiempo:** ejecutados a tiempo ÷ preventivos programados en el periodo **hasta hoy**. Los cancelados no cuentan; los futuros tampoco, porque todavía no pueden estar a tiempo.
3. **Movimientos con acta firmada:** asignaciones, devoluciones y recepciones del periodo con acta ÷ total. El diagnóstico no tiene línea base de este indicador; el tablero lo muestra como «Sin comparación» hasta que el administrador la registre.
4. **Tiempo para ubicar un equipo:** la especificación indica medirlo con cronómetro en la prueba piloto. El tablero muestra la línea base (35 min) sin valor calculado, y la **búsqueda global** de la barra superior permite resolverlo en segundos.
5. **Línea base por sede:** si la sede tiene línea base propia (p. ej. Itagüí, 10,7 %) se usa esa; si no, la general, y el tablero lo indica con «(general)».
6. **Gráficos (recharts):** paleta de dos colores validada con el verificador de accesibilidad (contraste ≥ 3:1 y separables con daltonismo). Nunca se mezclan porcentajes y horas en el mismo eje. Etiquetas directas en las barras y línea de referencia con la línea base en la evolución.
7. **Exportaciones:** Excel con encabezado, filtros y valores en pesos; CSV con punto y coma y BOM UTF-8, para que Excel en español (Colombia) lo abra con columnas separadas y tildes correctas. Se reutilizan los **mismos filtros** de cada pantalla: lo que se exporta es lo que se ve. Cada descarga queda en la bitácora (acción EXPORTAR).
8. **Bitácora de solo lectura** con el permiso de la Tabla 7 «Consultar tablero y reportes» (ver falla 2). Si se prefiere restringirla al coordinador y al administrador, hay que agregar esa fila a la Tabla 7 del informe; es un cambio de una línea.
9. **Parámetros:** cada uno tiene su validación: días enteros en rango, correos válidos sin repetir y URL con `http(s)://`. Si uno falla, no se guarda ninguno y el error aparece junto a su campo. La misma validación la usa `npm run parametro`.
10. **Respaldo (RNF-04):** `pg_dump` en formato personalizado más la copia de `storage/`, en `respaldos/AAAA-MM-DD_HHmm/`, conservando los últimos 14. **Se verificó la restauración** en una base aparte (`sigat_restauracion`): 460 activos, 526 eventos y 460 mantenimientos, iguales a la base original, y los cuatro triggers de inmutabilidad restaurados. La restauración no borra la carpeta `storage/` actual: la renombra.

### Capturas generadas (docs/capturas/)

| Archivo | Contenido |
|---|---|
| `tablero.png` | Tablero de indicadores con línea base, gráficos y tarjetas |
| `bitacora.png` | Bitácora filtrada por exportaciones, con el detalle de un evento |
| `parametros.png` | Parámetros del sistema y líneas base |
| `busqueda-global.png` | Búsqueda global en la barra superior |

---

## Resumen del proyecto (sprints 1 a 5)

| Sprint | HU | Casos nuevos | Aprobados en la 1.ª ejecución |
|---|---:|---:|---:|
| 1 | 9 | 66 | 51 (77,3 %) |
| 2 | 8 | 28 | 25 (89,3 %) |
| 3 | 8 | 18 | 17 (94,4 %) |
| 4 | 7 | 14 | 13 (92,9 %) |
| 5 | 7 | 13 | 12 (92,3 %) |
| **Total** | **39** | **139** | **118 (84,9 %)** |

Al cierre, los 139 casos están aprobados. El porcentaje de aprobación en la 1.ª ejecución pasó de 77,3 % a más del 90 % desde el Sprint 3.

---

## Revisión final del proyecto (26/09/2026)

A pedido del usuario se hizo una revisión completa: ejecución de todas las pruebas, compilación de producción, carga de demostración desde cero y revisión de seguridad de lo construido. Hallazgos y correcciones:

| # | Hallazgo | Tipo | Corrección | Evidencia |
|---|---|---|---|---|
| 1 | `npm run seed:demo` fallaba de forma intermitente en una base nueva: su transacción (436 activos + historia de mantenimientos) superaba el límite de 5 s de Prisma en un equipo cargado. Nunca se había ejecutado después de agregarle la historia en el Sprint 4 | Defecto | Límite de 120 s, igual que la importación | Base temporal `sigat_demo_prueba`: 436 activos, 436 preventivos programados (19 vencidos) y 191 mantenimientos de historia |
| 2 | Las exportaciones CSV no neutralizaban textos que Excel ejecuta como fórmulas (*CSV injection*): unas observaciones que empiecen por «=» se convertirían en fórmula al abrir el archivo | Seguridad | Se antepone un apóstrofo a los textos que empiezan por = + - @ (los números no cambian). El Excel (.xlsx) ya guardaba todo como texto | CP-122 |
| 3 | En producción se aceptaba el secreto JWT de ejemplo del `.env.example`, con el que cualquiera podría falsificar sesiones | Seguridad | En producción, el servidor no arranca si `JWT_SECRETO` tiene menos de 32 caracteres o es el de ejemplo | CP-123 |
| 4 | Una ejecución de las pruebas del frontend no arrancó («no tests») y una de las E2E no inició su servidor en 5 min, por la carga del equipo (compilación y bases temporales al mismo tiempo) | Infraestructura | Se repitieron por separado: 15/15 y 18/18 | — |

**Resultado de la revisión:** lint sin errores; `npm run build` del backend correcto; backend **108/108**, frontend **15/15** y E2E **18/18** (16,9 min). Total acumulado: **141 casos, todos aprobados**.

**Pendientes que no dependen del código:**
- ~~RNF-05, escaneo en iPhone con Safari~~: **probado por el usuario, funciona.**
- Tiempo para ubicar un equipo: el usuario decidió no medirlo; el tablero muestra la línea base (35 min) sin valor actual.
- ~~Quién ve la bitácora~~: **decisión del usuario (27/09/2026): solo coordinador y administrador.** Se agregó la fila «Consultar la bitácora de auditoría» a la Tabla 7 (especificación §6 y matriz `auditoria:ver`); CP-15 y CP-118 se actualizaron.
- ~~La captura del correo de alertas en Mailpit (§13)~~: **hecha el 27/09/2026.** Con Mailpit en ejecución y SIGAT en desarrollo, la revisión manual envió el correo «SIGAT · Alertas del 27/09/2026 (6 pendientes)» a los 3 destinatarios (`correo.enviado = true`, 3 notificaciones). Captura: `docs/capturas/correo-alertas-mailpit.png`.
- RNF-05: probar el escaneo en un iPhone con Safari.
- La medición del «tiempo para ubicar un equipo» en la prueba piloto (con cronómetro).
