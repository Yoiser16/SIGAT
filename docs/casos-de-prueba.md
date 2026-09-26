# Casos de prueba — SIGAT

Cada caso tiene un identificador `CP-xx` (automatizado con Vitest) o `E2E-xx` (automatizado con Playwright). El mismo identificador aparece en el nombre de la prueba en el código (`backend/tests`, `frontend/src/**/*.test.tsx`, `frontend/e2e`), para rastrear cada caso desde este documento hasta el código.

**Columnas:** *Resultado 1.ª ejecución* es lo que ocurrió la primera vez que se ejecutó el caso, sin correcciones. *Corrección aplicada* explica qué se cambió cuando falló. *Resultado final* es el estado al cerrar el sprint.

---

## Sprint 1 — Base del sistema, roles, registro de activos y migración

Ejecución: 25/09/2026. Entorno: Windows 11, Node 26.10, PostgreSQL 18.6, base `sigat_test`.

### Resumen

| Conjunto | Casos | Aprobados en 1.ª ejecución | Fallidos en 1.ª ejecución | Aprobados al cierre |
|---|---:|---:|---:|---:|
| Backend (Vitest + Supertest) | 54 | 51 | 3 | 54 |
| Frontend (Vitest) | 8 | 0 | 8 (no llegaron a ejecutarse) | 8 |
| Extremo a extremo (Playwright) | 4 | 0 | 4 | 4 |
| **Total** | **66** | **51 (77,3 %)** | **15 (22,7 %)** | **66 (100 %)** |

Casos por HU: HU-01: 16 · HU-02: 9 · HU-03: 4 · HU-04: 5 · HU-05: 3 · HU-06: 7 · HU-07: 9 · HU-08: 11 · HU-09: 8. Un caso puede cubrir varias HU. CP-29 y CP-33 cubren además la lógica base del código inmutable (HU-10), que se completa en el Sprint 2.

### Backend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-01 | HU-01 | Inicio de sesión válido y cookie segura | admin@altovalle.co / contraseña demo | 200; cookie `sigat_sesion` HttpOnly, Secure, SameSite=Strict; sin hash en la respuesta | Aprobado | — | Aprobado |
| CP-02 | HU-01 | Mensaje genérico ante credenciales inválidas | Contraseña errada; correo inexistente | 401 con el mismo mensaje «Correo o contraseña incorrectos.» en ambos casos | Aprobado | — | Aprobado |
| CP-03 | HU-01 | Bloqueo tras 5 intentos fallidos | 5 contraseñas erradas y luego la correcta | 6.º intento: 429 BLOQUEO_TEMPORAL aunque la contraseña sea correcta | Aprobado | — | Aprobado |
| CP-04 | HU-01 | El bloqueo expira a los 15 min | Reloj simulado | 15 → 1 → 0 minutos de bloqueo | Aprobado | — | Aprobado |
| CP-05 | HU-01 | Cierre de sesión | Usuario CONSULTA | 204 y cookie borrada | Aprobado | — | Aprobado |
| CP-06 | HU-01 | Acceso sin sesión o con token alterado | Sin cookie; token falso | 401 NO_AUTENTICADO | Aprobado | — | Aprobado |
| CP-07 | HU-01 | Usuario inactivo no ingresa | Usuario TECNICO desactivado | 401 con mensaje genérico | Aprobado | — | Aprobado |
| CP-08 | HU-01, HU-09 | Bitácora de inicios de sesión | 1 fallido y 1 exitoso | Eventos INICIO_SESION_FALLIDO e INICIAR_SESION; se actualiza `ultimoAcceso` | Aprobado | — | Aprobado |
| CP-09 | HU-02 | Solo ADMIN gestiona usuarios | 4 roles | 403 para COORDINADOR, TECNICO y CONSULTA; 200 para ADMIN; sin hashes | Aprobado | — | Aprobado |
| CP-10 | HU-02 | Contraseña temporal y cambio obligatorio | Usuario nuevo con rol TECNICO | Temporal de 10 caracteres; 403 CAMBIO_CONTRASENA_REQUERIDO hasta cambiarla; contraseña débil → 400; después del cambio, acceso normal | Aprobado | — | Aprobado |
| CP-11 | HU-02 | Protección del último ADMIN | Único ADMIN activo | Quitarle el rol o desactivarlo → 409 ULTIMO_ADMIN; con dos ADMIN sí se puede desactivar uno | Aprobado | — | Aprobado |
| CP-12 | HU-02 | Editar rol, restablecer contraseña y desactivar | Usuario CONSULTA | Rol cambiado; nueva temporal; evento ELIMINAR_LOGICO | Aprobado | — | Aprobado |
| CP-13 | HU-02 | Correo repetido o colaborador con usuario | tecnico2@…; colaborador ya vinculado | 409 en ambos | Aprobado | — | Aprobado |
| CP-14 | HU-02 | La desactivación surte efecto de inmediato | Sesión abierta de un TECNICO | La siguiente solicitud responde 401 | Aprobado | — | Aprobado |
| CP-15 | HU-01 | Matriz de permisos = Tabla 7 del informe | 13 acciones × 4 roles | Coincidencia exacta | Aprobado | — | Aprobado |
| CP-16 | HU-01 | Permisos aplicados en cada endpoint del Sprint 1 | 12 endpoints × 4 roles | 403 solo para los roles sin permiso | Aprobado | — | Aprobado |
| CP-17 | HU-01 | `/auth/yo` entrega los permisos del rol | CONSULTA | `activos:ver`, `tablero:ver`, `catalogos:ver` | Aprobado | — | Aprobado |
| CP-18 | HU-03 | Semilla de sedes y áreas | — | 4 sedes; Itagüí con dirección oficial y 7 áreas | Aprobado | — | Aprobado |
| CP-19 | HU-03 | Crear y editar sede | Código en minúsculas; código repetido; «AB1» | 201 con código en mayúsculas; 409; 400; desactivar y renombrar no la reactiva | Aprobado | — | Aprobado |
| CP-20 | HU-03 | No desactivar una sede con activos | Sede BEL con un activo | 409 | Aprobado | — | Aprobado |
| CP-21 | HU-03 | Área única por sede | Mismo nombre en RIO dos veces y en ENV | 201, 409, 201 | Aprobado | — | Aprobado |
| CP-22 | HU-04 | Semilla de colaboradores | — | 280 colaboradores, 96 asesores de preventa; TI = 1 coordinador y 2 técnicos | Aprobado | — | Aprobado |
| CP-23 | HU-04 | Registrar colaborador con documento único | Documento repetido; «1.037.654» | 201; 409 con mensaje que menciona «documento»; 400 | **Fallido**: el 409 decía «un campo único» en vez de «documento» | Con el adaptador de PostgreSQL, Prisma 7 informa el índice (`Colaborador_documento_key`) y no la lista de campos. Se ajustó `errores.ts` para extraer el campo del nombre del índice | Aprobado |
| CP-24 | HU-04 | Buscar colaboradores | «wilmar zapata»; documento | Encuentra por nombre y exactamente 1 por documento | Aprobado | — | Aprobado |
| CP-25 | HU-04 | No desactivar colaborador con activos | Colaborador con tableta asignada | 409 TIENE_ACTIVOS; sin activos, 200 | Aprobado | — | Aprobado |
| CP-26 | HU-05 | Semilla de categorías | — | 8 prefijos con frecuencias 180/180/120/120/90/365/90/365 | Aprobado | — | Aprobado |
| CP-27 | HU-05 | Crear categoría | Prefijo repetido; «AB»; frecuencia 0 | 201 con consecutivo 0; 409; 400; 400 | Aprobado | — | Aprobado |
| CP-28 | HU-05 | Prefijo inmutable si hay activos | IMP → IMX | 409 PREFIJO_EN_USO; la frecuencia sí cambia | Aprobado | — | Aprobado |
| CP-29 | HU-06, HU-10 | Registro y código automático | Portátil Lenovo | 201; código `ALT-POR-000N` consecutivo; estado DISPONIBLE; campos técnicos vacíos descartados | Aprobado | — | Aprobado |
| CP-30 | HU-06 | Estado según responsable | Con responsable | ASIGNADO | Aprobado | — | Aprobado |
| CP-31 | HU-06 | Serie normalizada y única | « sn… » y «SN…-…» | Se guarda en mayúsculas sin signos; la variante da 409 SERIE_DUPLICADA con el código existente; sin serie se permite | Aprobado | — | Aprobado |
| CP-32 | HU-06 | Validaciones | Sin marca; área de otra sede; responsable inactivo; garantía anterior a la compra; fecha dd/mm/aaaa; valor negativo | 400 con mensaje claro en cada caso | Aprobado | — | Aprobado |
| CP-33 | HU-06, HU-10 | Códigos con registros concurrentes | 20 registros en paralelo | 20 códigos distintos y consecutivos, sin huecos | Aprobado | — | Aprobado |
| CP-34 | HU-07 | Filtros del listado | 3 activos de prueba | Totales correctos por sede, categoría, estado, propiedad y revisión | Aprobado | — | Aprobado |
| CP-35 | HU-07 | Búsqueda | Código en minúsculas; serie con guion; nombre y documento del responsable | Encuentra el activo correcto en cada caso | Aprobado | — | Aprobado |
| CP-36 | HU-07 | Paginación y retirados | Tamaño 2; activo DADO_DE_BAJA | Páginas 2+1; el retirado se excluye salvo con `incluirRetirados`; no se puede editar (409) | Aprobado | — | Aprobado |
| CP-37 | HU-07 | Edición de campos permitidos | Modelo y observaciones; luego código, categoría, sede, responsable y estado | 200 en el primero; 400 CAMPO_NO_EDITABLE en los demás; la propiedad no se sobrescribe | Aprobado | — | Aprobado |
| CP-38 | HU-07 | CONSULTA solo lee | Rol CONSULTA | GET 200; PATCH y POST 403 | Aprobado | — | Aprobado |
| CP-39 | HU-09 | Bitácora de creación | Registro de equipo de red | Evento CREAR con usuario, IP y valores nuevos | Aprobado | — | Aprobado |
| CP-40 | HU-09 | Bitácora de modificación | Cambio de valor de compra | Solo el campo cambiado: anterior 18000000 → nuevo 18500000 | Aprobado | — | Aprobado |
| CP-41 | HU-09 | Sin contraseñas en la bitácora | Eventos de Usuario | Ningún `hashContrasena` ni hash bcrypt | Aprobado | — | Aprobado |
| CP-42 | HU-09 | Trigger de PostgreSQL | UPDATE y DELETE directos por SQL | Excepción «La bitácora de auditoría es inmutable…» | Aprobado | — | Aprobado |
| CP-43 | HU-09 | Bloqueo en la aplicación | update, delete, deleteMany con Prisma | Error «no se puede modificar ni eliminar» | Aprobado | — | Aprobado |
| CP-44 | HU-09 | Auditoría de catálogos | Crear y renombrar área | Eventos CREAR y ACTUALIZAR con el nombre anterior | Aprobado | — | Aprobado |
| CP-45 | HU-08 | Fechas en formatos mixtos | 15/03/2022, 2022-03-15, 5-mar-21, 05.11.2019, celda de fecha, serie Excel 44000, N/A, 31/02/2022, «ayer» | Fechas correctas; N/A vacía; las imposibles se marcan inválidas | Aprobado | — | Aprobado |
| CP-46 | HU-08 | Normalización de valores, propiedad, tipos y sedes | «$ 3.250.000», «Renting», «Handheld», «sede ppal», «Bodega Rionegro»… | Valores y códigos correctos | Aprobado | — | Aprobado |
| CP-47 | HU-08 | Series incompletas | «», «N/A», «sin serie», «5CD1», « 5cd-123 abcd » | Las 4 primeras incompletas; la última normalizada y completa | Aprobado | — | Aprobado |
| CP-48 | HU-08 | Similitud de nombres | Orden invertido, errores de digitación, abreviaturas, nombre distinto | 1; > 0,9; ≥ 0,6; < 0,3 | Aprobado | — | Aprobado |
| CP-49 | HU-08 | Vista previa del archivo heredado | inventario_ti_2025.xlsx | 445 leídas, 436 válidas, 9 duplicadas (cada una escrita distinto que la original), 23 serie incompleta, 0 inválidas; nada creado aún | **Fallido**: un duplicado tenía la serie idéntica a la original (solo difería en espacios alrededor, que se recortan) | Defecto del **generador de datos**: la variante « serie » no cambiaba la escritura visible. Se reemplazó por una variante con espacio intermedio. En la 2.ª ejecución volvió a fallar: una serie solo numérica (Zebra) no cambia al pasarla a minúsculas; el generador ahora descarta las variantes idénticas | Aprobado (3.ª ejecución) |
| CP-50 | HU-08 | Emparejamiento de responsables | Mismo archivo | Exactos > 100; hay aproximados y no encontrados; toda propuesta es la primera sugerencia y supera el umbral | Aprobado | Se ajustó después de la falla encontrada en la migración real (ver registro): los aproximados dudosos no tienen propuesta | Aprobado |
| CP-51 | HU-08 | Archivos no válidos | .txt; .xlsx falso | 400 con mensaje claro | Aprobado | — | Aprobado |
| CP-52 | HU-08, HU-09 | Confirmar la importación | Aceptar las sugerencias | 436 importadas, 9 duplicadas descartadas, 23 para revisión, 262 en ITA, conteo por categoría = §1; 52 arrendados; 436 eventos CREAR + 1 IMPORTAR | **Fallido**: la prueba contó 11 arrendados | Defecto **de la prueba**: la consulta filtraba por `observaciones contains ''`, lo que excluye los registros con observaciones nulas. Se cambió para contar por los identificadores registrados en la bitácora | Aprobado |
| CP-53 | HU-08 | No confirmar dos veces; reimportar | Misma importación; mismo archivo | 409; la segunda vista previa detecta 413 «ya existen» y deja 23 válidas | Aprobado | — | Aprobado |
| CP-62 | HU-08 | Regresión: ex empleados sin preselección | 6 responsables que ya no están en la empresa | Ninguno EXACTO ni con propuesta automática | Aprobado | Caso nuevo, agregado por la falla de la migración real | Aprobado |

### Frontend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-54 | HU-07 | Formato de fechas | 2024-03-15T00:00Z | «15/03/2024», sin desfase horario | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |
| CP-55 | HU-07 | Formato de moneda | «4200000» | «$ 4.200.000» | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |
| CP-56 | HU-07 | URL de filtros | Filtros con vacíos | Omite los vacíos | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |
| CP-57 | HU-06 | Errores de validación por campo | Respuesta 400 del backend | Mapa campo → mensaje | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |
| CP-58 | HU-01 | Ruta protegida sin sesión | `/auth/yo` → 401 | Redirige al inicio de sesión | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |
| CP-59 | HU-01 | Ruta sin permiso | CONSULTA en Usuarios | Aviso «Su rol no tiene permiso…» | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |
| CP-60 | HU-02 | Cambio de contraseña obligatorio | `debeCambiarContrasena` | Redirige a cambiar la contraseña | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |
| CP-61 | HU-02 | ADMIN accede a Usuarios | ADMIN | Muestra la pantalla | **Fallido** (no se ejecutó) | Ver nota ¹ | Aprobado |

¹ En la 1.ª ejecución ningún caso del frontend llegó a correr: los procesos de Vitest no arrancaron en 60 s (`Timeout waiting for worker to respond`). Se midió que cargar el entorno de navegador simulado (jsdom 27) tardaba unos 44 s por proceso y que, con dos archivos en paralelo, se superaba el límite. Además, un proceso huérfano de un script de depuración ocupaba un núcleo completo del procesador. Correcciones: se terminó el proceso huérfano, se reemplazó jsdom por happy-dom (más liviano) y los archivos de prueba del frontend se ejecutan uno a la vez. Después de eso, los 8 casos pasaron.

### Extremo a extremo (Playwright)

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| E2E-01 | HU-01, HU-08 | Importación con el asistente de 3 pasos | tecnico1; inventario_ti_2025.xlsx | Análisis 445/436/9/23; reporte 436 importadas y 23 en revisión; el listado muestra 436 | **Fallido**: después de «Ingresar» la aplicación volvía al inicio de sesión | Defecto **de la aplicación**: al iniciar sesión se vaciaba toda la caché de TanStack Query (`clear()`) y el proveedor de sesión quedaba suscrito a una consulta eliminada. Ahora se descartan solo los datos distintos de la sesión | Aprobado |
| E2E-02 | HU-01, HU-06, HU-07 | Registrar activo y encontrarlo | Lenovo ThinkPad, serie «pf-4x9k2m» | Mensaje con el código ALT-POR-xxxx; serie PF4X9K2M; búsqueda «PF 4X9K2M» lo encuentra; la serie repetida muestra error | **Fallido** (mismo defecto de sesión) | Mismo arreglo. En la 2.ª ejecución falló por un defecto **de la prueba**: navegaba antes de que terminara el inicio de sesión; se agregó la espera | Aprobado |
| E2E-03 | HU-04, HU-02 | Registrar colaboradora, crearle usuario y cambio obligatorio | Paula Andrea Restrepo Mejía | Temporal de 10 caracteres; el primer ingreso exige el cambio y luego entra al inicio | **Fallido** (mismo defecto de sesión) | Tres defectos **de la prueba**, corregidos uno por uno: (1) faltaba esperar el inicio de sesión; (2) buscaba «Asesor», pero el buscador busca por nombre o documento (se amplió el caso para registrar primero a la colaboradora, lo que cubre también HU-04); (3) escribía en el buscador antes de que se cerrara el diálogo, y la etiqueta «Nueva contraseña *» incluye el asterisco | Aprobado |
| E2E-04 | HU-01 | Credenciales inválidas y rol CONSULTA | contabilidad@… | Mensaje genérico; sin botón «Registrar activo» ni menú Usuarios; aviso de permiso en /admin/usuarios | **Fallido** (mismo defecto de sesión) | Mismo arreglo más la espera del inicio de sesión | Aprobado |

---

### Mediciones de rendimiento (RNF-03)

No aplica en el Sprint 1: la hoja de vida y el escaneo se construyen en el Sprint 2 (ver más abajo).

---

## Sprint 2 — Etiquetas QR, escaneo, hoja de vida y verificación

Ejecución: 25/09/2026. Mismo entorno del Sprint 1. Las pruebas E2E se ejecutan sobre la compilación de producción del frontend (`vite build` + `preview`).

### Resumen

| Conjunto | Casos nuevos | Aprobados en 1.ª ejecución | Fallidos en 1.ª ejecución | Aprobados al cierre |
|---|---:|---:|---:|---:|
| Backend (Vitest + Supertest) | 20 | 20 | 0 | 20 |
| Frontend (Vitest) | 3 | 3 | 0 | 3 |
| Extremo a extremo (Playwright) | 5 | 2 | 3 (1 de ellos no llegó a ejecutarse) | 5 |
| **Total del Sprint 2** | **28** | **25 (89,3 %)** | **3 (10,7 %)** | **28 (100 %)** |

**Regresión (casos del Sprint 1 durante el Sprint 2):** fallaron dos veces, ambas por defectos de las pruebas y no de la aplicación. (1) **CP-18** exigía exactamente 7 áreas en Itagüí, pero CP-44 crea un área ahí; al cambiar el orden de ejecución de los archivos, falló. Ahora verifica las áreas de la semilla por nombre. (2) **E2E-01** esperaba el primer inicio de sesión solo 15 s; con el equipo cargado, justo después de arrancar el servidor, tardó 7,6 s en responder y ~12 s en mostrar la página siguiente. La espera subió a 45 s. Total acumulado al cierre: **94 casos, 94 aprobados**.

Casos por HU: HU-10: 2 · HU-11: 5 · HU-12: 2 · HU-13: 3 · HU-14: 8 · HU-15: 1 · HU-16: 6 · HU-17: 5. Un caso puede cubrir varias HU; la lógica base de HU-10 también se probó en el Sprint 1 (CP-29 y CP-33).

### Backend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-63 | HU-10 | Trigger de código inmutable | UPDATE directo por SQL y por Prisma | Excepción «inmutable»; otros campos sí se actualizan | Aprobado | — | Aprobado |
| CP-64 | HU-10 | Códigos no reutilizados | Categoría RES | Sin repetidos; ninguno supera el consecutivo | Aprobado | — | Aprobado |
| CP-65 | HU-11 | Contenido y nivel del QR | URL con «/» final; código en minúsculas; URL ajena | `https://…/a/ALT-TAB-0042`, nivel Q; se extrae el código; URL ajena → nulo | Aprobado | — | Aprobado |
| CP-66 | HU-11 | Etiqueta de un activo | 1 activo | PDF de 1 hoja carta (612 × 792), nombre `etiqueta-ALT-RES-xxxx.pdf` | Aprobado | — | Aprobado |
| CP-67 | HU-11 | Lote y casilla inicial | 31 activos por filtro; 30 por ids; 30 desde la casilla 2 | 2 hojas; 1 hoja; 2 hojas | Aprobado | — | Aprobado |
| CP-68 | HU-11 | Validaciones, permisos y bitácora | CONSULTA; cuerpo vacío; filtro sin resultados; casilla 31 | 403; 400; 400 «No hay activos…»; 400; evento EXPORTAR | Aprobado | — | Aprobado |
| CP-69 | HU-13 | Búsqueda por código | Código en minúsculas; inexistente; «TAB-12» | 200; 404 «No existe ningún activo con el código…»; 400 | Aprobado | — | Aprobado |
| CP-70 | HU-14 | Hoja de vida completa | Tableta con responsable y edición posterior | Datos, responsable con área, garantía vigente, eventos ACTUALIZAR y CREAR; igual por id y por código | Aprobado | — | Aprobado |
| CP-71 | HU-14 | Sin autenticación y referencias inválidas | Sin cookie; «cualquier-cosa»; ALT-ZZZ-0001 | 401; 400; 404 | Aprobado | — | Aprobado |
| CP-72 | HU-14, RNF-03 | Tiempo de respuesta del servidor | 20 consultas | Promedio < 1 s | Aprobado (promedio 70 ms; máximo 116 ms) | — | Aprobado |
| CP-73 | HU-17 | Cálculo con los datos del diagnóstico | 262 esperados, 236 encontrados, 6 con diferencia, 20 faltantes, 3 participantes, 3,5 h | Índice 9,92 %; 10,5 horas-técnico | Aprobado | — | Aprobado |
| CP-74 | HU-17 | Casos límite del cálculo | Sin esperados; lectura repetida; activo fuera de la lista; 45 min × 2 | Índice 0; se cuenta una vez; no suma; 1,5 h | Aprobado | — | Aprobado |
| CP-75 | HU-16 | Abrir sesión y congelar la lista | Sede nueva con 10 activos (1 en tránsito, 1 de baja) | 8 esperados; 2 participantes; un activo creado después no entra | Aprobado | — | Aprobado |
| CP-76 | HU-16 | Una sesión abierta por sede; permisos | Segunda apertura; CONSULTA; CONSULTA como participante | 409; 403; 400 | Aprobado | — | Aprobado |
| CP-77 | HU-16 | Clasificación de lecturas | URL, código en minúsculas, otra sede, código inexistente, texto ajeno, sin etiqueta, activo en tránsito | ENCONTRADO; repetida ignorada; OTRA_SEDE; NO_REGISTRADO ×3 (`SIN-ETIQUETA-001`); ENCONTRADO sin contar para el índice | Aprobado | — | Aprobado |
| CP-78 | HU-16 | Diferencia y participantes | Marcar diferencia; lectura de un no participante | ENCONTRADO_CON_DIFERENCIA con detalle; 403 NO_PARTICIPANTE | Aprobado | — | Aprobado |
| CP-79 | HU-17 | Cierre y conciliación | 8 esperados: 5 encontrados, 1 con diferencia, 2 faltantes; 2 h × 2 participantes | Índice 37,5 %; 4 horas-técnico; lista de faltantes; acciones sugeridas | Aprobado | — | Aprobado |
| CP-80 | HU-17 | Sesión cerrada | Lectura y cierre después de cerrar | 409; evento de bitácora con los totales; se puede abrir una nueva | Aprobado | — | Aprobado |
| CP-81 | HU-14 | Verificaciones en la hoja de vida | Activo leído con diferencia | Aparece la lectura con su resultado | Aprobado | — | Aprobado |
| CP-85 | HU-16 | Unirse a una sesión abierta | Coordinador que no participa; luego CONSULTA | Antes de unirse: 403 al leer; se une (200) y ya registra lecturas (201); CONSULTA no puede unirse (403) | Aprobado | Caso agregado tras la revisión del usuario (ver registro, falla n.º 8) | Aprobado |

### Frontend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-82 | HU-12 | Código desde la URL del QR | URL propia, en minúsculas y ajena | Código correcto o nulo | Aprobado | — | Aprobado |
| CP-83 | HU-13 | Código digitado abreviado | «alt-tab-0042», «TAB-42», «tab42», «ALT TAB 0042», «42», «TABLETA» | ALT-TAB-0042 en los cuatro primeros; nulo en los dos últimos | Aprobado | — | Aprobado |
| CP-84 | HU-14 | Línea de tiempo en lenguaje sencillo | Eventos CREAR, importación y ACTUALIZAR | «Registro del activo…», «Importado del inventario heredado», «Se actualizó: serie, área» | Aprobado | — | Aprobado |

### Extremo a extremo (Playwright)

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| E2E-05 | HU-11 | Etiquetas por lote y desde la hoja de vida | 2 tabletas seleccionadas; todo el resultado; 1 activo | PDF `etiquetas-2.pdf`; hoja completa (guardada en capturas); `etiqueta-ALT-TAB-xxxx.pdf` | Aprobado | — | Aprobado |
| E2E-06 | HU-14 | URL de la etiqueta sin sesión | `/a/{código}` de un activo de Itagüí | Pide iniciar sesión sin mostrar datos; luego abre la hoja de vida; CONSULTA no ve «Imprimir etiqueta» | Aprobado | En una ejecución posterior falló en cadena: usaba ALT-ESC-0001, que solo existía si E2E-01 había importado el inventario. Ahora crea sus propios datos (defecto **de la prueba**) | Aprobado |
| E2E-07 | HU-13, HU-14, HU-15, RNF-02, RNF-03 | Celular: inicio de campo, código digitado, PWA y rendimiento | Pixel 7 emulado; «esc-1»; 10 lecturas con red Fast 4G | Inicio en /campo; botón ≥ 44 px; ALT-ESC-0001; manifiesto y service worker; máximo < 2 s | **Fallido**: el botón «Ver» también coincidía con «Volver» | Tres ejecuciones con defectos distintos: (1) **prueba**: búsqueda exacta del botón; (2) **prueba**: con la red y la CPU limitadas, recargar la página en cada medición agotaba el tiempo; ahora se usa «Escanear otro», como en el uso real; (3) **rendimiento real**: con CPU 4× el máximo fue 6,2 s. Se optimizó la aplicación (ver registro) y la medición pasó a usar el reloj de la página y el perfil de red que indica RNF-03 | Aprobado (desde la 5.ª ejecución de la suite; ver registro) |
| E2E-08 | HU-16, HU-17 | Verificación completa | Envigado; lecturas por API y en el celular: diferencia, otra sede, sin etiqueta y repetida | Contadores en vivo; índice = (3 + 1) ÷ esperados × 100 en el celular y en la conciliación del escritorio | **Fallido**: la lectura digitada en el celular respondió 201 en el servidor, pero la pantalla siguió como si esperara | **Causa no confirmada.** Ejecutada sola, pasó. En la corrida fallida, E2E-07 había fallado sin cerrar su contexto de celular (con un escáner esperando la cámara). Se agregó el cierre garantizado de los contextos y no volvió a fallar en 3 ejecuciones completas | Aprobado |
| E2E-09 | HU-12, HU-14, RNF-02 | Escaneo con cámara simulada | Video MJPEG con el QR de ALT-ESC-0001 como cámara de Chrome | Un toque en «Escanear»; la cámara lee el QR y abre la hoja de vida | **No se ejecutó** (depende del proyecto de escritorio, que falló) | Pasó la primera vez que se ejecutó. En una ejecución posterior de la suite completa falló de forma intermitente: la cámara se quedó en «Iniciando…» 20 s (aislada pasó 3 de 3, en 3,6–5,1 s). Causa no confirmada; se asocia con la carga del equipo. **Mejora de la aplicación:** si la cámara no responde en 12 s se muestra un mensaje con el botón «Reintentar» (antes podía quedarse esperando sin salida), y la espera por un escáner anterior tiene un tope de 2,5 s. La prueba espera hasta 40 s y no pulsa «Reintentar» | Aprobado |

### Mediciones de rendimiento (RNF-03)

Ver `docs/registro-desarrollo.md`, sección «Medición de RNF-03».

---

## Sprint 3 — Asignaciones, traslados, actas y bajas

Ejecución: 25/09/2026. Mismo entorno de los sprints anteriores.

### Resumen

| Conjunto | Casos nuevos | Aprobados en 1.ª ejecución | Fallidos en 1.ª ejecución | Aprobados al cierre |
|---|---:|---:|---:|---:|
| Backend (Vitest + Supertest) | 14 | 14 | 0 | 14 |
| Frontend (Vitest) | 1 | 1 | 0 | 1 |
| Extremo a extremo (Playwright) | 3 | 2 | 1 | 3 |
| **Total del Sprint 3** | **18** | **17 (94,4 %)** | **1 (5,6 %)** | **18 (100 %)** |

**Regresión:** los 94 casos de los sprints 1 y 2 siguieron aprobados en todas las ejecuciones del Sprint 3. En la primera ejecución E2E del sprint, E2E-09 (cámara) no llegó a correr porque depende de que pasen las pruebas de escritorio. Total acumulado al cierre: **112 casos, 112 aprobados**.

Casos por HU: HU-18: 6 · HU-19: 4 · HU-20: 4 · HU-21: 1 · HU-22: 3 · HU-23: 2 · HU-24: 3 · HU-25: 4. Un caso puede cubrir varias HU.

### Backend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-86 | HU-18, HU-19, HU-20 | Asignación pendiente de firma y acta | Portátil disponible; colaboradora de Itagüí | Movimiento 201 pendiente; el activo sigue DISPONIBLE; al firmar: acta ACT-AAAA-NNNNN, activo ASIGNADO con responsable y área; PDF descargable (incluso por CONSULTA); bitácora del acta y del activo | Aprobado | — | Aprobado |
| CP-87 | HU-18 | Transiciones inválidas de la asignación | Colaborador de otra sede; activo ya asignado; colaborador inactivo | 409 OTRA_SEDE; 409 REQUIERE_DEVOLUCION; 400 | Aprobado | — | Aprobado |
| CP-88 | HU-19 | Validación de la firma | PNG de 1 píxel; JPEG; documento con puntos; estado vacío; segunda firma | 400 «La firma está vacía…»; 400; 400; 400; 409 ACTA_FIRMADA | Aprobado | — | Aprobado |
| CP-89 | HU-18 | Movimiento abandonado | Dos asignaciones seguidas sin firmar | La primera no se puede firmar (409 MOVIMIENTO_REEMPLAZADO); historial: PENDIENTE y REEMPLAZADO; la segunda se firma | Aprobado | — | Aprobado |
| CP-90 | HU-20 | Números de acta con firmas simultáneas | 6 firmas en paralelo | 6 números distintos | Aprobado | — | Aprobado |
| CP-91 | HU-21 | Devolución | Activo asignado; activo disponible | Disponible → 409; asignado → quien devuelve firma y el activo queda DISPONIBLE sin responsable | Aprobado | — | Aprobado |
| CP-92 | HU-22, HU-23 | Traslado completo | Itagüí → Rionegro | Salida: EN_TRANSITO sin acta; no se puede asignar en tránsito; aparece en «traslados pendientes»; recepción pendiente de firma; al firmar: DISPONIBLE en Rionegro; segunda recepción 409 | Aprobado | — | Aprobado |
| CP-93 | HU-22 | Reglas del traslado | Misma sede; activo asignado | 400; 409 REQUIERE_DEVOLUCION | Aprobado | — | Aprobado |
| CP-94 | HU-24 | Historial por colaborador y en la hoja de vida | Asignación y devolución firmadas | 2 movimientos (más reciente primero), ambos con acta FIRMADA; la hoja de vida los incluye | Aprobado | — | Aprobado |
| CP-95 | HU-18, HU-20 | Inmutabilidad en la base | UPDATE y DELETE directos por SQL | Excepción «inmutable» en Movimiento y en Acta | Aprobado | — | Aprobado |
| CP-96 | HU-18 | Permisos | Rol CONSULTA | 403 al asignar, trasladar y firmar | Aprobado | — | Aprobado |
| CP-97 | HU-25 | Solicitud y aprobación | Técnico solicita; segunda solicitud; técnico intenta aprobar; coordinador aprueba | 201; 409 BAJA_PENDIENTE; 403; activo DADO_DE_BAJA, evento ELIMINAR_LOGICO; ya no se puede rechazar ni volver a solicitar | Aprobado | — | Aprobado |
| CP-98 | HU-25 | Baja de un activo asignado | Obsolescencia; hurto | 409 REQUIERE_DEVOLUCION; en hurto se aprueba y se registra la devolución automática (SIN_ACTA) con la observación | Aprobado | — | Aprobado |
| CP-99 | HU-25 | Rechazo y exclusiones | Rechazo sin comentario; con comentario; motivo DEVOLUCION_PROVEEDOR; CONSULTA solicita | 400; RECHAZADA y el activo sigue DISPONIBLE; 400; 403 | Aprobado | — | Aprobado |

### Frontend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-100 | HU-24 | Descripción de los movimientos | Los 4 tipos | «Entregado a…», «Devuelto por…», «Origen → destino (en tránsito)», «Recibido en…»; URL del PDF | Aprobado | — | Aprobado |

### Extremo a extremo (Playwright)

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| E2E-10 | HU-18, HU-19, HU-20, HU-24 | Asignar, firmar con el mouse y descargar el PDF | Colaborador nuevo; portátil nuevo | Nombre y documento prellenados; «Confirmar» deshabilitado sin firma; acta ACT-…; PDF válido; hoja de vida «Asignado» con el acta; historial del colaborador | Aprobado | — | Aprobado |
| E2E-11 | HU-22, HU-23, HU-19 | Trasladar y recibir en el celular | Itagüí → Rionegro; técnico 2 en Pixel 7 | Activo en tránsito; «Traslados por recibir» en el inicio de campo; recepción; firma con el dedo; activo disponible en Rionegro | **Fallido**: la firma no se registraba y «Confirmar» seguía deshabilitado | Defecto **de la prueba**. Primera hipótesis (incorrecta): en un celular emulado los eventos de mouse no dibujan; se cambió a eventos táctiles reales, y siguió fallando. Causa real, vista en la captura: el recuadro de firma quedaba **fuera de la pantalla** (el formulario del celular es más alto que la vista) y la prueba tocaba coordenadas no visibles. Ahora desplaza el recuadro a la vista antes de firmar, como haría la persona. Dos reintentos no llegaron a ejecutarse por causas ajenas (servidor de pruebas lento y PostgreSQL sin responder un momento) | Aprobado |
| E2E-12 | HU-25 | Solicitar y aprobar una baja | Impresora de Bello | El técnico solicita y no ve «Aprobar»; el coordinador aprueba; el activo queda dado de baja y sale del listado | Aprobado | — | Aprobado |

---

## Sprint 4 — Mantenimientos, alertas y arrendamientos

Ejecución: 25/09/2026. Mismo entorno de los sprints anteriores.

### Resumen

| Conjunto | Casos nuevos | Aprobados en 1.ª ejecución | Fallidos en 1.ª ejecución | Aprobados al cierre |
|---|---:|---:|---:|---:|
| Backend (Vitest + Supertest) | 10 | 9 | 1 | 10 |
| Frontend (Vitest) | 1 | 1 | 0 | 1 |
| Extremo a extremo (Playwright) | 3 | 3 | 0 | 3 |
| **Total del Sprint 4** | **14** | **13 (92,9 %)** | **1 (7,1 %)** | **14 (100 %)** |

**Regresión:** en las ejecuciones completas fallaron dos casos de sprints anteriores. **E2E-08** falló por un defecto de la aplicación que solo aparece con el equipo cargado: la página del celular se congelaba ~18 s al iniciar el sonido de confirmación, antes de mostrar el resultado. Se corrigió en `lib/dispositivo.ts`. **E2E-01** superó la espera de 15 s del análisis del archivo heredado; se amplió a 45 s. En la ejecución final pasaron los 112 casos anteriores. Total acumulado al cierre: **126 casos** (backend 98/98, frontend 13/13, E2E 15/15).

Casos por HU: HU-26: 3 · HU-27: 4 · HU-28: 3 · HU-29: 3 · HU-30: 2 · HU-31: 2 · HU-32: 2. Un caso puede cubrir varias HU.

### Backend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-101 | HU-26 | Primer preventivo automático | Impresora nueva (IMP, cada 90 días) | Preventivo PROGRAMADO, generado automáticamente, para la fecha de registro + 90 días | Aprobado | — | Aprobado |
| CP-102 | HU-27, HU-26 | Ejecución de un preventivo | Diagnóstico, actividades y costo 45.000 | EJECUTADO con técnico y costo; «a tiempo»; siguiente preventivo en ejecución + 90 días; bitácora; la hoja de vida muestra primero el programado | Aprobado | — | Aprobado |
| CP-103 | HU-27 | Correctivo con el equipo asignado | Computador asignado con acta; falla «No enciende» | EN_MANTENIMIENTO al reportar; al ejecutar vuelve a ASIGNADO con el mismo responsable; «a tiempo» no aplica; no programa otro | Aprobado | — | Aprobado |
| CP-104 | HU-27 | Validaciones y permisos | Fecha futura; campos vacíos; rol CONSULTA; segundo preventivo; ejecución repetida | 400; 400; 403; 409 PREVENTIVO_PROGRAMADO; 409 «ya fue ejecutado» | Aprobado | — | Aprobado |
| CP-105 | HU-28 | Vistas y cumplimiento con tolerancia | 3 impresoras con 3, 4 y 10 días de atraso | 3 días → a tiempo; 4 → fuera de tiempo; la de 10 aparece en vencidos; próximos filtra por código; resumen con tolerancia 3 y porcentaje | Aprobado | — | Aprobado |
| CP-106 | HU-29 | Revisión de alertas y correo resumen | Garantía que vence en 10 días; preventivo vencido; contrato que vence en 20 días | Los tres aparecen en sus secciones; correo a los 3 destinatarios guardado como .eml (sin SMTP); 3 notificaciones; bitácora «manual» | **Fallido**: la prueba no encontró «Subject: SIGAT» en el archivo | Defecto **de la prueba**: el asunto lleva «·» y se codifica en UTF-8. Se verifica el encabezado y el HTML, y se busca el contrato sin los cortes *quoted-printable* | Aprobado |
| CP-107 | HU-29 | Permisos y notificaciones propias | Coordinador, técnico y consulta intentan ejecutar; técnico marca una ajena | 403 × 3; 404 para la ajena; el coordinador marca una y luego todas; quedan 0 sin leer | Aprobado | — | Aprobado |
| CP-108 | HU-30 | Proveedores | NIT sin dígito de verificación; NIT repetido; técnico crea; edición del teléfono | 400 con mensaje; 409 «NIT»; 403; solo cambia el teléfono y la bitácora guarda solo ese campo; correo en minúsculas | Aprobado | — | Aprobado |
| CP-109 | HU-31 | Contrato y recepción con foto | Contrato 2026–2027; tableta arrendada; foto PNG; activo propio | Fin anterior al inicio → 400; recepción 201 con 1 foto; el activo queda asociado; repetir → 409; propio → 409 NO_ARRENDADO; detalle con resumen 1/1/0; foto descargable | Aprobado | — | Aprobado |
| CP-110 | HU-32 | Devolución al proveedor | Tableta asignada; otra disponible | Asignada → 409 «devolución del colaborador»; disponible → DEVUELTO_PROVEEDOR, preventivos cancelados, hoja de vida con recepción y devolución; repetir → 409; listado con conteos 2/2/1 | Aprobado | — | Aprobado |

### Frontend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-111 | HU-28 | Situación de los mantenimientos | Fechas alrededor del 25/09/2026 | Vencido, por vencer (0 a 7 días), programado; textos «venció hace 5 días», «mañana»; «hoy» en hora de Colombia | Aprobado | — | Aprobado |

### Extremo a extremo (Playwright)

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| E2E-13 | HU-26, HU-27, HU-28 | Reportar falla y registrar la reparación | Portátil nuevo; técnico 1 | Preventivo programado visible; «Reportar falla» → en mantenimiento; «Registrar mantenimiento» con costo → vuelve a su estado; aparece en «Ejecutados»; indicador «Preventivos a tiempo» | Aprobado | — | Aprobado |
| E2E-14 | HU-29 | Revisión de alertas y notificaciones | Portátil con garantía por vencer | El administrador ejecuta la revisión; aviso con garantías y archivo .eml; el coordinador ve la campana con notificaciones sin leer, las marca como leídas y no ve el botón de revisión | Aprobado | — | Aprobado |
| E2E-15 | HU-30, HU-31, HU-32 | Proveedor, recepción y devolución | Proveedor nuevo; tableta arrendada; contrato CA-2024-001 | Proveedor en la lista; recepción con foto en el contrato; devolución → «Devuelto al proveedor»; hoja de vida con la sección de arrendamiento y la foto | Aprobado | — | Aprobado |

---

## Sprint 5 — Indicadores, reportes, bitácora y configuración

Ejecución: 26/09/2026. Mismo entorno de los sprints anteriores.

### Resumen

| Conjunto | Casos nuevos | Aprobados en 1.ª ejecución | Fallidos en 1.ª ejecución | Aprobados al cierre |
|---|---:|---:|---:|---:|
| Backend (Vitest + Supertest) | 8 | 8 | 0 | 8 |
| Frontend (Vitest) | 2 | 2 | 0 | 2 |
| Extremo a extremo (Playwright) | 3 | 2 | 1 | 3 |
| **Total del Sprint 5** | **13** | **12 (92,3 %)** | **1 (7,7 %)** | **13 (100 %)** |

**Regresión:** en la primera ejecución completa falló **CP-15** (Sprint 1, matriz de permisos igual a la Tabla 7). La causa fue un permiso nuevo creado para la bitácora; se retiró y la bitácora usa «Consultar tablero y reportes» (ver el registro de desarrollo). En la ejecución final pasaron todos los casos anteriores. Total acumulado al cierre: **139 casos** (backend 106/106, frontend 15/15, E2E 18/18).

Casos por HU: HU-33: 4 · HU-34: 2 · HU-35: 2 · HU-36: 2 · HU-37: 3 · HU-38: 2 · HU-39: 2. Un caso puede cubrir varias HU.

### Backend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-112 | HU-33 | Discrepancia y horas-técnico frente a la línea base | Itagüí: dos sesiones cerradas en marzo de 2025 (20 % y 8 %); Bello: 10 % | Itagüí toma la última: 8 %, base 10,7 % (propia), variación −25,23 %; horas 90 (−30,77 %); evolución [20, 8]; Bello usa la base general 10,8 %; vista general 8,33 % y 96 h; fechas invertidas → 400 | Aprobado | — | Aprobado |
| CP-113 | HU-33 | Preventivos a tiempo, actas firmadas y tarjetas | Envigado, febrero de 2025: 3 preventivos (0, 3 y 5 días de atraso), 1 cancelado, 1 correctivo; 3 movimientos, 1 con acta | 66,67 % (2 de 3) frente a 54,2 % (+23,01 %); actas 33,33 % sin línea base; tarjetas por estado, sede y categoría | Aprobado | — | Aprobado |
| CP-114 | HU-34 | Líneas base | Coordinador guarda; admin edita la de mantenimientos y crea una de Rionegro; duplicado; datos inválidos | 403; 200 con 7 líneas y la unidad del indicador; bitácora con 54,2 → 55; 409; 400 | Aprobado | — | Aprobado |
| CP-115 | HU-35 | Inventario a Excel y CSV con filtros | Rionegro + categoría Redes; un switch con «;» y comillas en los textos | Excel: título, encabezado en la fila 4, tantas filas como el listado, valor numérico; CSV: BOM, «;», comillas escapadas, filas = total + 1; evento EXPORTAR; formato pdf → 400 | Aprobado | — | Aprobado |
| CP-116 | HU-36 | Movimientos y mantenimientos | Todos los movimientos; preventivos en vista «todos» | Excel con todas las filas; CSV con las columnas de fechas y «A tiempo»; solo preventivos | Aprobado | — | Aprobado |
| CP-117 | HU-38 | Reporte de una verificación | Sesión de Bello con una lectura y un equipo sin etiqueta, cerrada | PDF válido (también para CONSULTA); Excel con 7 hojas (Resumen, Faltantes, Con diferencia, Otra sede, No registrados, Encontrados, Acciones sugeridas); resumen coincide; 2 eventos EXPORTAR | Aprobado | — | Aprobado |
| CP-118 | HU-37 | Bitácora con filtros, solo lectura | Filtros por usuario, acción, entidad y fechas | Más reciente primero; filtros exactos; hoy > 0 y 2020 = 0; opciones; fechas invertidas → 400; todos los roles la leen, DELETE → 404, sin sesión → 401 | Aprobado (con el permiso nuevo) | En la regresión se retiró el permiso nuevo (falla de diseño detectada por CP-15); el caso se ajustó a la Tabla 7: todos los roles leen y nadie edita | Aprobado |
| CP-119 | HU-39 | Parámetros | Valores inválidos (−2, correo malo, URL sin protocolo) junto con uno válido; clave desconocida; cambio válido | 400 con un error por parámetro y **nada** guardado; 400; tolerancia 5 aplicada en mantenimientos; destinatarios normalizados sin repetir; bitácora con 3 → 5; coordinador → 403 | Aprobado | — | Aprobado |

### Frontend

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-121 | HU-37 | Detalle legible de la bitácora (agregado tras la revisión del usuario) | Revisión de alertas con total, origen, correo enviado y destinatarios; cambio de estado y de garantía; parámetro; IP local | «Revisión de alertas»; tabla Dato/Antes/Después con «No», fechas dd/mm/aaaa, estados en español, listas separadas por comas; «Tolerancia para «a tiempo» (días)»; «Este equipo» | Aprobado | — | Aprobado |
| CP-120 | HU-33 | Lectura de la variación | Discrepancia −25,93 %; a tiempo −10 % y +23,01 %; 0; sin dato | «▼ 25,93 % frente a la línea base» es mejora (bajar es mejor); bajar el cumplimiento empeora; subirlo mejora; igual; sin comparación | Aprobado | — | Aprobado |

### Extremo a extremo (Playwright)

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| E2E-16 | HU-33, HU-34 | Tablero y línea base | Coordinador; administrador | Tarjetas con línea base 10,8 % y 54,2 %; gráficos; al filtrar Itagüí, 10,7 %; el coordinador no ve Parámetros; el admin cambia el tiempo de ubicación a 30 min y el tablero lo refleja | Aprobado | — | Aprobado |
| E2E-17 | HU-35, HU-36, HU-37 | Exportar y ver en la bitácora | Inventario de Rionegro; mantenimientos | CSV con tantas filas como el listado y todas de Rionegro; Excel; bitácora filtrada por «Exportación» con el número de registros | Aprobado | — | Aprobado |
| E2E-18 | HU-38, HU-39 | Reporte de verificación, parámetros y búsqueda global | Sesión de Rionegro; tolerancia −1 y 4 | PDF y Excel descargados; −1 muestra «No puede ser negativo.»; 4 se aplica en mantenimientos; la búsqueda global encuentra el activo y abre su hoja de vida | **Fallido**: sin activos en la base al ejecutar el archivo solo | Defecto **de la prueba**: dependía de activos creados por otras pruebas. Ahora crea el suyo | Aprobado |

---

## Revisión final (26/09/2026)

Casos agregados en la revisión final del proyecto. Los defectos se encontraron por revisión de código, no por una prueba; cada caso se escribió junto con su corrección.

| ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución | Corrección aplicada | Resultado final |
|---|---|---|---|---|---|---|---|
| CP-122 | HU-35 | CSV sin inyección de fórmulas | Textos que empiezan por =, + y @; números negativos y decimales | Los textos llevan un apóstrofo delante; los números no cambian (−5; 1,5) | Aprobado | — | Aprobado |
| CP-123 | HU-01 | Secreto JWT seguro en producción | Secreto de ejemplo, secreto corto y secreto aleatorio de 32 caracteres; el de ejemplo en desarrollo | Producción rechaza los dos primeros y acepta el tercero; desarrollo acepta el de ejemplo | Aprobado | — | Aprobado |

**Ejecución completa final:** backend 108/108, frontend 15/15, E2E 18/18. **Total acumulado: 141 casos, todos aprobados.**
