# Manual técnico — SIGAT

> Versión del Sprint 3. Se amplía al cierre de cada sprint.

## 1. Arquitectura

SIGAT tiene tres capas (Figura 1 del informe):

```mermaid
flowchart LR
  subgraph Presentación
    A["React 18 + Vite<br/>/admin (escritorio)<br/>/campo (PWA, Sprint 2)"]
  end
  subgraph Lógica
    B["API REST Express 5<br/>módulos: auth, catalogos, activos,<br/>movimientos, mantenimientos, contratos,<br/>verificacion, indicadores, auditoria"]
    C["Servicios transversales:<br/>bitácora · PDF/QR · tareas programadas"]
  end
  subgraph Datos
    D[("PostgreSQL 18<br/>Prisma 7")]
    E["storage/<br/>(importaciones, actas, firmas)"]
    F["SMTP / Mailpit"]
  end
  A -- "HTTPS + JSON<br/>(proxy /api, mismo origen)" --> B
  B --> C
  B --> D
  B --> E
  C --> F
```

- El navegador llama a `/api/...` en el mismo origen del frontend. En desarrollo, Vite reenvía esas llamadas al backend (`localhost:3000`). Por eso la cookie de sesión puede ser `sameSite=strict` y no hace falta configurar CORS.
- Cada módulo del backend tiene sus rutas (`*.rutas.ts`) y, cuando la lógica lo amerita, un servicio (`*.servicio.ts`). Lo común está en `src/shared/`.

## 2. Modelo de datos

```mermaid
erDiagram
  Sede ||--o{ Area : tiene
  Sede ||--o{ Activo : ubica
  Sede ||--o{ LineaBase : "referencia (opcional)"
  Area ||--o{ Colaborador : agrupa
  Area |o--o{ Activo : ubica
  Colaborador ||--o| Usuario : "tiene cuenta"
  Colaborador |o--o{ Activo : "responsable de"
  Categoria ||--o{ Activo : clasifica
  Proveedor ||--o{ ContratoArrendamiento : firma
  ContratoArrendamiento |o--o{ Activo : "arrienda"
  Usuario |o--o{ EventoAuditoria : genera
  Sede ||--o{ SesionVerificacion : "se verifica en"
  Usuario ||--o{ SesionVerificacion : abre
  Usuario }o--o{ SesionVerificacion : participa
  SesionVerificacion ||--o{ EsperadoVerificacion : congela
  Activo ||--o{ EsperadoVerificacion : "es esperado"
  SesionVerificacion ||--o{ LecturaVerificacion : registra
  Activo |o--o{ LecturaVerificacion : "es leído"
  Usuario ||--o{ LecturaVerificacion : lee
  Activo ||--o{ Movimiento : "tiene"
  Sede |o--o{ Movimiento : "origen y destino"
  Colaborador |o--o{ Movimiento : "entrega o recibe"
  Usuario ||--o{ Movimiento : registra
  Movimiento ||--o| Acta : "se firma en"
  Activo ||--o{ SolicitudBaja : "se solicita"
  Usuario ||--o{ SolicitudBaja : "solicita o resuelve"
  Activo ||--o{ Mantenimiento : "recibe"
  Usuario |o--o{ Mantenimiento : "ejecuta"
  Activo ||--o{ RecepcionArrendado : "se recibe"
  ContratoArrendamiento ||--o{ RecepcionArrendado : documenta
  Activo ||--o{ DevolucionProveedor : "se devuelve"
  ContratoArrendamiento ||--o{ DevolucionProveedor : documenta
  Usuario ||--o{ Notificacion : recibe

  Sede { uuid id string codigo UK string nombre string direccion string ciudad bool activa }
  Area { uuid id string nombre uuid sedeId }
  Colaborador { uuid id string documento UK string nombres string apellidos string cargo uuid areaId bool activo }
  Usuario { uuid id string correo UK string hashContrasena enum rol uuid colaboradorId UK bool activo bool debeCambiarContrasena }
  Categoria { uuid id string prefijo UK int frecuenciaMantenimientoDias int ultimoConsecutivo }
  Activo { uuid id string codigo UK string serie UK json especificaciones enum propiedad enum estado bool requiereRevision }
  Proveedor { uuid id string nit UK string razonSocial }
  ContratoArrendamiento { uuid id string numero UK date fechaInicio date fechaFin decimal canonMensual }
  EventoAuditoria { uuid id datetime fecha string accion string entidad json valoresAnteriores json valoresNuevos string ip }
  LineaBase { uuid id string indicador decimal valor string unidad string fuente date fecha }
  Parametro { uuid id string clave UK json valor string descripcion }
  SesionVerificacion { uuid id enum estado datetime inicio datetime fin int totalEsperados int totalFaltantes decimal indiceDiscrepancia decimal horasTecnico }
  EsperadoVerificacion { uuid sesionId PK uuid activoId PK }
  LecturaVerificacion { uuid id string codigoLeido enum resultado string detalleDiferencia datetime fecha }
  Movimiento { uuid id enum tipo datetime fecha uuid trasladoId string observaciones }
  Acta { uuid id string numero UK string estadoEquipo string accesorios string firmaReceptorRuta string pdfRuta datetime fechaFirma }
  SolicitudBaja { uuid id enum motivo string justificacion enum estado datetime fechaResolucion string comentarioResolucion }
  Mantenimiento { uuid id enum tipo enum estado date fechaProgramada date fechaEjecucion string diagnostico string actividades decimal costo bool generadoAutomaticamente }
  RecepcionArrendado { uuid id date fecha string estadoFisico string accesorios string observaciones string_array fotos }
  DevolucionProveedor { uuid id date fecha string estadoFisico string accesorios string observaciones string_array fotos }
  Notificacion { uuid id string tipo string mensaje string enlace bool leida datetime fecha }
```

- Todas las tablas tienen `id` UUID, `creadoEn` y `actualizadoEn`, salvo `EventoAuditoria`, que tiene `fecha`.
- Índices exigidos por RNF-03: `codigo` y `serie` (únicos), `sedeId`, `responsableId` y `estado`, además de `categoriaId`.
- Migraciones versionadas en `backend/prisma/migrations/`: `20260925120152_sprint1_base` (incluye el trigger de la bitácora) `20260925162840_sprint2_verificacion_parametros` (incluye el trigger que impide cambiar el código del activo) , `20260925232810_sprint3_movimientos_actas_bajas` (secuencia `acta_numero_seq` y triggers que impiden editar o borrar movimientos y actas) y `20260926014512_sprint4_mantenimientos_arrendamiento_alertas`. El Sprint 5 no agrega tablas.
- **EsperadoVerificacion** no figura en la Tabla 6 del informe: es la tabla de apoyo que guarda la lista de activos esperados congelada al abrir una sesión (§5.7). La relación N:M de participantes la crea Prisma en la tabla `_ParticipantesVerificacion`.

## 3. Decisiones de diseño relevantes

| Tema | Decisión |
|---|---|
| Código del activo | `ALT-{PREFIJO}-{0000}`, generado dentro de una transacción con `UPDATE Categoria SET ultimoConsecutivo = ultimoConsecutivo + n`. Ese UPDATE bloquea la fila de la categoría, así que los registros simultáneos esperan su turno y nunca repiten el número (probado con 20 registros en paralelo, CP-33). El código es inmutable. |
| Serie | Se guarda normalizada (mayúsculas, sin espacios ni signos) y es única. Así se detectan duplicados escritos distinto. |
| Estado, sede y responsable | No se editan por PATCH: cambiarán solo mediante movimientos (Sprint 3), para conservar la trazabilidad. |
| Catálogos | Baja lógica (`activa`/`activo`). No se desactiva una sede con activos vigentes ni un colaborador con activos a cargo. El prefijo de una categoría no cambia si ya tiene activos. |
| Validación | zod 4 con mensajes en español. Los valores por defecto van solo en los esquemas de creación (en zod 4, `.partial()` los aplicaría y un PATCH sobrescribiría campos). |
| Errores | Formato único `{ error: { codigo, mensaje, detalles? } }`. Validación → 400 con detalle por campo; duplicado → 409 con el nombre del campo; transición inválida → 409. |
| Importación | En dos fases: vista previa (análisis guardado en `storage/importaciones/{id}.json`, sin tocar la base) y confirmación (una sola transacción). Los duplicados se detectan por serie normalizada. Las fechas aceptan 6 formatos y los responsables se emparejan por similitud de nombres (ver §5). |

## 4. Etiquetas QR, escaneo y PWA (Sprint 2)

| Tema | Implementación |
|---|---|
| Código inmutable (HU-10) | Además de la validación de la API, el trigger `activo_codigo_inmutable` lanza una excepción ante cualquier UPDATE que cambie `Activo.codigo`. |
| Contenido del QR | Solo la URL `{URL_PUBLICA}/a/{codigo}` (parámetro `URL_PUBLICA`), con nivel de corrección **Q** (paquete `qrcode`). Ningún dato del activo va en el QR. |
| PDF de etiquetas (HU-11) | `pdfkit`, hoja carta (612 × 792 pt) con una cuadrícula de 3 × 10 etiquetas de 50 × 25 mm. Márgenes y separaciones en los parámetros `ETIQUETA_*` (por defecto: superior 14,7 mm, izquierdo 17 mm, entre columnas 15,95 mm, entre filas 0 mm). Permite empezar en cualquier casilla (1–30). Cada impresión queda en la bitácora (`EXPORTAR`). |
| Ruta `/a/{codigo}` | Protegida: sin sesión va a `/login?volver=/a/{codigo}` y después redirige a la hoja de vida (versión de campo en celulares y de escritorio en computadores). |
| Escáner (HU-12) | `html5-qrcode` con `facingMode: environment` (cámara trasera), 10 cuadros por segundo, linterna si `torchFeature()` la soporta. Se carga de forma diferida (`React.lazy`) porque pesa unos 100 KB comprimidos. En modo continuo (verificación) ignora la misma etiqueta durante 3 s. |
| Código digitado (HU-13) | Acepta el código completo o abreviado (`TAB-42` → `ALT-TAB-0042`). La API también acepta la URL completa. |
| Hoja de vida (HU-14) | `GET /activos/{id o código}/hoja-de-vida`: una sola solicitud con datos, responsable, garantía, contrato, línea de tiempo (bitácora) y verificaciones. Tiempo en el servidor: 70 ms en promedio (CP-72). |
| PWA (HU-15) | `vite-plugin-pwa`: manifiesto en español (`start_url: /campo`, `display: standalone`), íconos de 192, 512 y 512 *maskable* generados con `npm run iconos -w frontend`, y un service worker que guarda en caché la interfaz. Los datos (`/api`) siempre se consultan al servidor: no hay funcionamiento sin conexión (fuera de alcance, §15). |
| Retroalimentación (§5.7) | Vibración (`navigator.vibrate`) y tonos (Web Audio) distintos para cada resultado de lectura. |

## 5. Verificación de inventario (HU-16, HU-17)

1. **Abrir:** se crea la sesión y, en la misma transacción, se congela en `EsperadoVerificacion` la lista de activos de la sede que no están retirados ni en tránsito. Solo puede haber una sesión abierta por sede. Quien abre queda como participante.
2. **Lecturas:** cada escaneo se clasifica así:
   - código de un activo de esta sede → ENCONTRADO;
   - activo de otra sede → OTRA_SEDE;
   - código inexistente, texto ajeno o equipo sin etiqueta (`SIN-ETIQUETA-001`…) → NO_REGISTRADO.

   La restricción única (`sesionId`, `codigoLeido`) hace que una lectura repetida se ignore, incluso si dos técnicos leen el mismo equipo a la vez. El técnico puede marcar «área o responsable diferente» (ENCONTRADO_CON_DIFERENCIA). Solo los participantes registran lecturas.
3. **Cerrar:** la función pura `calcularConciliacion()` (probada con los datos del diagnóstico, CP-73) calcula faltantes, índice de discrepancia, sobrantes y horas-técnico, que se guardan en la sesión junto con un evento de bitácora.
4. Un activo de la sede que no estaba en la lista esperada (por ejemplo, llegó en tránsito después de abrir) se registra como ENCONTRADO con una nota, pero no cuenta para el índice.

## 6. Movimientos, actas y bajas (Sprint 3)

| Tema | Implementación |
|---|---|
| Flujo con acta (HU-18 a HU-21, HU-23) | 1) `POST /movimientos/asignacion`, `/devolucion` o `/traslado/{id}/recepcion` crea el movimiento **pendiente de firma**: el activo no cambia. 2) `POST /actas/{movimientoId}/firmar` recibe la firma (PNG en base64) y los datos del acta; en una sola transacción crea el acta, aplica el cambio al activo según §5.2 y registra la bitácora. |
| Estado de firma | Se calcula, no se guarda: FIRMADA (tiene acta), PENDIENTE (sin acta y es el último movimiento del activo), REEMPLAZADO (se registró otro después), SIN_ACTA (desvinculación automática por pérdida o hurto), NO_APLICA (salida de traslado). |
| Traslado (HU-22, HU-23) | La salida pone el activo EN_TRANSITO de inmediato, sin acta. La salida y la recepción comparten `trasladoId` (el id de la salida). `GET /movimientos/traslados-pendientes` lista los activos en tránsito con los días transcurridos. |
| Firma (HU-19) | `signature_pad` sobre un `<canvas>` con `touch-action: none`, escalado a la densidad de la pantalla. El servidor exige un PNG válido de al menos 1,2 KB (una firma vacía pesa menos). |
| Acta PDF (HU-20) | `pdfkit`: empresa, número, fecha (hora de Bogotá), datos del activo, quién entrega y quién recibe, estado, accesorios, observaciones, firma y pie con el código del activo. Se guarda en `storage/actas/ACT-AAAA-NNNNN.pdf` y la firma en `storage/firmas/`. Número tomado de la secuencia `acta_numero_seq`. |
| Inmutabilidad | Triggers `movimiento_inmutable` y `acta_inmutable` (UPDATE y DELETE lanzan una excepción). Las correcciones se registran como un movimiento inverso. |
| Bajas (HU-25) | `POST /bajas` (bajas:solicitar) → `POST /bajas/{id}/aprobar` o `/rechazar` (bajas:autorizar). Al aprobar: DADO_DE_BAJA (evento ELIMINAR_LOGICO). Si el activo está asignado se exige la devolución, salvo en pérdida o hurto (devolución automática sin acta). |
| Historial (HU-24) | `GET /movimientos` con filtros por activo, colaborador (como origen o destino), sede, tipo y fechas. La hoja de vida incluye los movimientos y las bajas del activo. |

## 6.1 Mantenimientos, alertas y arrendamiento (Sprint 4)

| Tema | Implementación |
|---|---|
| Modelo | `Mantenimiento` (tipo PREVENTIVO/CORRECTIVO, estado PROGRAMADO/EJECUTADO/CANCELADO), `RecepcionArrendado`, `DevolucionProveedor` (fecha, estado físico, accesorios, observaciones, fotos) y `Notificacion`. Migración `sprint4_mantenimientos_arrendamiento_alertas`. |
| Programación (HU-26) | `programarPreventivosFaltantes()` crea un preventivo para cada activo vigente de una categoría con frecuencia que no tenga uno programado: desde la última ejecución o, si no hay, desde la fecha de registro. Es idempotente; se llama al crear e importar activos, al iniciar el servidor y en la revisión diaria. Al ejecutar un preventivo se crea el siguiente en la misma transacción. |
| Ejecución (HU-27) | `POST /mantenimientos/{id}/ejecutar`: fecha (no futura), diagnóstico, actividades, costo; guarda el técnico. Si el activo estaba EN_MANTENIMIENTO vuelve a ASIGNADO (con responsable) o DISPONIBLE. Correctivo: `POST /mantenimientos` con `enviarAMantenimiento`. |
| Cumplimiento (HU-28) | «A tiempo» = `fechaEjecucion ≤ fechaProgramada + TOLERANCIA_MANTENIMIENTO_DIAS`, calculado al consultar. `GET /mantenimientos?vista=proximos|vencidos|ejecutados|todos` devuelve la página y un resumen. «Hoy» se calcula en America/Bogota. |
| Alertas (HU-29) | `alertas.servicio.ts`: `node-cron` con `0 7 * * *` y `timezone: 'America/Bogota'` (se desactiva con `ALERTAS_DIARIAS=false`). Un correo HTML y texto con nodemailer; si el SMTP falla, se guarda un .eml en `storage/correos/`. Crea una `Notificacion` por usuario destinatario y un evento `RevisionAlertas`. `POST /alertas/ejecutar` exige `parametros:editar` (ADMIN). |
| Correo (`.env`) | `SMTP_HOST` (localhost), `SMTP_PUERTO` (1025; 465 usa TLS), `SMTP_USUARIO`, `SMTP_CONTRASENA`, `SMTP_REMITENTE`, `SMTP_DESACTIVADO`. |
| Arrendamiento (HU-30 a HU-32) | Rutas `/proveedores` y `/contratos` (`contratos:gestionar` para escribir). La recepción asocia el activo arrendado al contrato. La devolución exige DISPONIBLE, deja DEVUELTO_PROVEEDOR y cancela los preventivos pendientes. Fotos con multer (3 × 5 MB, JPG/PNG/WebP) en `storage/arrendamiento/`, servidas por `GET /contratos/fotos/{tipo}/{id}/{indice}`. |
| OpenAPI | Endpoints del sprint en `shared/openapi-sprint4.ts` (versión 0.4.0). |

## 6.2 Indicadores, reportes, bitácora y parámetros (Sprint 5)

| Tema | Implementación |
|---|---|
| Indicadores (HU-33) | `indicadores.servicio.ts` los calcula al consultar (`GET /indicadores?sedeId&desde&hasta`). Variación = (actual − base) ÷ base × 100. Cada indicador indica si mejora al bajar (`mejorSiBaja`). La línea base de la sede tiene prioridad sobre la general. |
| Líneas base (HU-34) | `GET/PUT /lineas-base`; la unidad sale del indicador; no puede haber dos para el mismo indicador y la misma sede (409). Escritura con `parametros:editar` (ADMIN). |
| Exportaciones (HU-35, HU-36) | `GET /exportar/{activos|movimientos|mantenimientos}?formato=xlsx|csv` reutiliza las funciones de filtro de cada listado (`construirFiltro`, `filtroMovimientos`, `consultaMantenimientos`). `indicadores/tabla.ts` genera Excel (exceljs: título, encabezado fijo, autofiltro, formato de pesos) y CSV (`;` y BOM UTF-8). Máximo 20 000 filas. Evento EXPORTAR en la bitácora. |
| Reporte de verificación (HU-38) | `verificacion/reporte.ts`: PDF con pdfkit (resumen, fórmulas y listas con la acción sugerida, pie con página) y Excel de 7 hojas. `GET /verificaciones/{id}/reporte?formato=pdf|xlsx`. |
| Bitácora (HU-37) | `GET /auditoria` (filtros y paginación; las fechas se interpretan en hora de Colombia) y `GET /auditoria/opciones`. Permiso `auditoria:ver` (ADMIN y COORDINADOR), fila de la Tabla 7 agregada el 27/09/2026. Solo lectura: no hay rutas de escritura, la extensión de Prisma y el trigger lo impiden. |
| Parámetros (HU-39) | `shared/parametros.ts` define grupo, etiqueta, valor por defecto y **esquema zod** de cada parámetro. `PUT /parametros` valida todos y guarda todos o ninguno, con un evento ACTUALIZAR (valores anteriores y nuevos). |
| Tablero (frontend) | `pages/admin/Tablero.tsx` con recharts (barras de línea base frente a actual en %, línea de evolución con la línea base como referencia) y barras HTML para los totales. |

## 7. Seguridad (RNF-01)

| Control | Implementación |
|---|---|
| Contraseñas | bcrypt con costo 12 (mínimo 10). Política: 8 caracteres o más, con letras y números. Las contraseñas temporales tienen 10 caracteres, sin caracteres ambiguos. |
| Sesión | JWT firmado (HS256, 8 h) en la cookie `sigat_sesion`, **httpOnly + secure + sameSite=strict**. El frontend nunca ve el token. En cada solicitud se consulta el usuario en la base, así que desactivarlo o cambiarle el rol surte efecto de inmediato. |
| Intentos de inicio de sesión | 5 fallidos en 15 minutos bloquean el correo temporalmente (429). El mensaje es genérico y el tiempo de respuesta es igual aunque el correo no exista. |
| Autorización | Middleware `requierePermiso()` en cada ruta, según la matriz de `src/shared/permisos.ts` (Tabla 7). El frontend recibe los permisos en `/auth/yo` y oculta lo que el rol no puede usar. |
| Primer ingreso | Con `debeCambiarContrasena`, el backend responde 403 a todo excepto `/auth/yo`, `/auth/cambiar-contrasena` y `/auth/logout`. |
| Cabeceras | helmet (CSP, HSTS, X-Frame-Options, etc.). Se desactiva la CSP solo en `/api/docs` para Swagger UI. |
| Inyección SQL | Prisma parametriza todas las consultas. El único SQL manual (crear bases) valida el nombre con una expresión regular. |
| Bitácora | Solo inserción, con dos barreras: (1) una extensión del cliente Prisma impide update/delete; (2) el trigger `evento_auditoria_inmutable` lanza una excepción ante UPDATE o DELETE, incluso desde pgAdmin. Nunca se guardan contraseñas ni hashes. |
| Redirección tras el inicio de sesión | Solo se aceptan rutas internas (evita redirecciones abiertas). |

## 8. Emparejamiento de responsables en la importación

1. **Exacto:** las mismas palabras en cualquier orden, sin tildes ni mayúsculas («PEREZ GOMEZ JUAN» = «Juan Pérez Gómez»). Se vincula automáticamente.
2. **Aproximado:** similitud entre 0 y 1. Cada palabra se compara con la más parecida del otro nombre mediante la distancia de Levenshtein (acepta errores de digitación) y se penalizan las palabras que faltan o sobran. Se muestran hasta 5 candidatos con similitud ≥ 0,55.
3. **Preselección:** solo si el mejor candidato tiene similitud ≥ 0,75 y le saca al menos 0,05 al segundo. Si no, la coincidencia se marca «Dudosa» y el usuario debe elegir. Esta regla nació de una falla real de la migración (ver `registro-desarrollo.md`).
4. **No encontrado:** el activo queda sin responsable y el nombre original se guarda en las observaciones.

## 9. Pruebas

- `backend/tests/`: Vitest + Supertest sobre `sigat_test`. `tests/preparar-base.ts` migra, vacía (TRUNCATE) y siembra la base antes de cada ejecución. Los archivos corren en serie porque comparten la base.
- `frontend/src/**/*.test.tsx`: Vitest + Testing Library + happy-dom.
- `frontend/e2e/`: Playwright. Levanta su propia API (3100, contra `sigat_test`) y el frontend compilado para producción (`vite build` + `preview`, puerto 5174). El proyecto `camara` simula la cámara con un video MJPEG que contiene un QR real (`--use-file-for-fake-video-capture`), así que el escáner decodifica una etiqueta de verdad.

## 10. Despliegue y respaldo

**Respaldo (RNF-04):** `npm run respaldo` ejecuta `backend/scripts/respaldo.ts`:
1. `pg_dump -F c` de la base de `DATABASE_URL` a `respaldos/AAAA-MM-DD_HHmm/sigat.dump`. Busca `pg_dump.exe` en `C:\Program Files\PostgreSQL\<versión>\bin` o en `PG_BIN`.
2. Copia `storage/` (actas, firmas, fotos, importaciones y correos).
3. Escribe `respaldo.json` y conserva los últimos `RESPALDOS_A_CONSERVAR` (14).

**Restauración:** `npm run restaurar -- <carpeta>` ejecuta `pg_restore --clean --if-exists --single-transaction` y reemplaza `storage/`. La carpeta anterior no se borra: se renombra a `storage-antes-de-restaurar-<marca>`. Pide confirmación escrita (`SI`), salvo con `--si`.

**Prueba realizada (26/09/2026):** respaldo de `sigat` (0,19 MB) y restauración en la base nueva `sigat_restauracion`: 460 activos, 526 eventos de bitácora y 460 mantenimientos en ambas, y los triggers `acta_inmutable`, `activo_codigo_inmutable`, `evento_auditoria_inmutable` y `movimiento_inmutable` presentes.

**Programación diaria:** Programador de tareas de Windows (README §9).

**Despliegue en producción (recomendado):** `npm run build`; API con `node backend/dist/server.js` como servicio de Windows (por ejemplo con NSSM) y el frontend compilado (`frontend/dist`) servido por IIS o por un proxy inverso con HTTPS que redirija `/api` al puerto de la API. Configure `NODE_ENV=production` (exige cambio de contraseña temporal y cookie `secure`), un `JWT_SECRETO` largo, el SMTP real y `URL_PUBLICA`.
