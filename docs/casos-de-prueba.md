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

## Mediciones de rendimiento (RNF-03)

No aplica en el Sprint 1: la hoja de vida y el escaneo se construyen en el Sprint 2, donde se medirá el tiempo de carga con la simulación «Fast 4G» de Chrome DevTools.
