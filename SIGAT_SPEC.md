# SIGAT — Especificación para el desarrollo del software

**Sistema Integral de Gestión de Activos Tecnológicos con identificación QR**
Caso de estudio: Distribuciones Altovalle S.A.S. (empresa ficticia con fines académicos)
Proyecto de Práctica Empresarial — Ingeniería de Sistemas, Uniremington
Autor del proyecto: Yoiser Stiven Agualimpia Dávila

---

## 0. Instrucciones para quien desarrolla (léelas primero)

Este documento es la fuente de verdad del proyecto. El informe académico de la práctica ya describe este sistema (requerimientos, arquitectura, modelo de datos, roles, sprints e indicadores), así que **el software debe coincidir con lo que aquí se especifica**. Reglas:

1. **No cambies el stack, los nombres de los módulos, los roles, los códigos de requerimientos (RF/RNF) ni de historias (HU) sin consultarlo primero con el usuario.** Si algo no es viable, explica por qué y propone la alternativa más cercana.
2. **Trabaja sprint por sprint** (sección 9). Al terminar cada sprint: ejecuta todas las pruebas, actualiza la documentación, haz commit y **detente** para que el usuario (que actúa como revisor) apruebe antes de continuar.
3. **Trazabilidad obligatoria:** cada historia de usuario implementada debe poder rastrearse a su código (HU-xx) en commits, pruebas y en `docs/registro-desarrollo.md`.
4. **Registra métricas reales, sin maquillarlas** (sección 13): número de casos de prueba, cuántos pasaron en la primera ejecución, fallas encontradas y cómo se corrigieron, resultados de la migración. Estos datos irán al informe académico.
5. **Interfaz y documentación en español** (Colombia). Nombres del dominio en español (activo, sede, colaborador, mantenimiento…); código técnico puede usar inglés.
6. **Explica lo que construyes.** El usuario debe sustentar el proyecto; al cerrar cada sprint, resume en lenguaje sencillo qué se hizo, cómo funciona y qué decisiones se tomaron.

---

## 1. Contexto del negocio

Distribuciones Altovalle S.A.S. es un mayorista de consumo masivo con **cuatro sedes**:

| Código | Sede | Dirección | Tipo |
|---|---|---|---|
| ITA | Itagüí (sede principal) | Carrera 50 n.º 36-24, Itagüí | Oficinas administrativas + centro de distribución |
| RIO | Rionegro | Km 3 vía Rionegro-Llanogrande | Bodega satélite |
| BEL | Bello | (dirección de ejemplo) | Sala comercial |
| ENV | Envigado | (dirección de ejemplo) | Sala comercial |

- Parque tecnológico: **436 activos** (262 en Itagüí). Composición: 118 computadores de escritorio, 64 portátiles, 96 tabletas de preventa, 58 terminales portátiles de captura, 42 impresoras, 34 equipos de red, 6 servidores, 18 elementos de respaldo (UPS, proyectores).
- **52 equipos en arrendamiento operativo** con dos proveedores.
- Área de TI: 1 coordinador + 2 técnicos de soporte. Unos 280 colaboradores, de ellos 96 asesores de preventa.
- Problema: inventario en hoja de cálculo, actas en papel, traslados por chat, etiquetas escritas a mano, mantenimientos en un calendario personal. Resultado: 10,8 % de registros no conciliados, 17 tabletas perdidas en 2025, 54,2 % de mantenimientos a tiempo.

**Objetivo del sistema:** gestionar el ciclo de vida de los activos (registro → asignación → uso → mantenimiento → traslado → baja), identificando cada equipo con una etiqueta QR y permitiendo verificar el inventario escaneando desde el celular.

---

## 2. Stack tecnológico (obligatorio, coincide con el informe)

| Capa | Tecnología |
|---|---|
| Backend | Node.js LTS vigente (22 o 24), **Express**, TypeScript |
| Base de datos | **PostgreSQL 16**, ORM **Prisma** (migraciones versionadas) |
| Autenticación | JWT en cookie `httpOnly` + `secure` + `sameSite=strict`; contraseñas con **bcrypt** |
| Validación | zod (entradas de la API) |
| Códigos QR | paquete `qrcode`, nivel de corrección de errores **Q** |
| PDF (actas y hojas de etiquetas) | `pdfkit` |
| Excel/CSV (importar y exportar) | `exceljs` |
| Correo | `nodemailer`; en desarrollo usar **Mailpit** (ejecutable de Windows, sin instalación) |
| Tareas programadas | `node-cron`, zona horaria `America/Bogota` |
| Documentación de API | OpenAPI 3 servida en `/api/docs` (Swagger UI) |
| Frontend | React 18 + Vite + TypeScript, React Router, TanStack Query, Tailwind CSS |
| PWA | `vite-plugin-pwa` (instalable en el celular, manifest e íconos) |
| Escaneo QR | `html5-qrcode` (cámara trasera por defecto) |
| Firma en pantalla | `signature_pad` (o `react-signature-canvas`) |
| Gráficos | `recharts` |
| Pruebas | Vitest + Supertest (backend), Playwright (flujos extremo a extremo) |
| Infraestructura local | **Sin Docker.** PostgreSQL instalado de forma nativa en Windows y Mailpit como ejecutable |

**HTTPS en desarrollo:** los navegadores solo permiten usar la cámara en contextos seguros. `localhost` funciona en el computador; para el celular ver la sección siguiente. El frontend usa proxy de `/api` al backend para que todo salga por el mismo origen HTTPS.

### Entorno de desarrollo del usuario (obligatorio tenerlo en cuenta)

- **Sistema operativo: Windows 10/11.** El desarrollo se hace en **VS Code con la extensión de Claude Code**, usando la terminal integrada (PowerShell).
- **Todos los scripts deben ser multiplataforma**: definirlos como scripts de `npm` o en Node/TypeScript (no usar `.sh`, `rm -rf`, `export VAR=...` ni sintaxis exclusiva de bash). Usar `cross-env` para variables de entorno en scripts y `path.join` para rutas.
- Los comandos del README se escriben para **PowerShell**.
- Agregar `.gitattributes` con `* text=auto eol=lf` para evitar problemas de fin de línea.
- **No usar Docker en ningún paso.** El usuario no lo maneja. Todo se ejecuta de forma nativa en Windows.
- **Base de datos:** PostgreSQL 16 o superior instalado con el instalador oficial para Windows (incluye pgAdmin). El README debe explicar paso a paso la instalación (qué opciones marcar, la contraseña del usuario `postgres`, el puerto 5432), cómo crear las bases `sigat` y `sigat_test` y cómo agregar la carpeta `bin` de PostgreSQL al PATH si hace falta. Incluir un script `npm run db:setup` que cree las bases si no existen, aplique migraciones y ejecute la semilla.
- **Correo en desarrollo:** Mailpit como ejecutable de Windows (se descarga el `.zip`, se descomprime y se ejecuta `mailpit.exe`; bandeja web en `http://localhost:8025`, SMTP en el puerto 1025). Si Mailpit no está corriendo, el sistema **no debe fallar**: debe registrar el correo en consola y guardarlo como archivo `.eml` en `storage/correos/`. Documentar también cómo usar una cuenta de Gmail con contraseña de aplicación como alternativa para enviar correos reales en la demostración.
- **Probar la cámara desde el celular:** el celular y el computador deben estar en la misma red Wi-Fi. Opción A: certificado local con `mkcert` (instalable con `winget` o `choco`) y Vite con `--host`; documentar cómo permitir el puerto en el Firewall de Windows y cómo confiar en el certificado en Android/iOS. Opción B (más sencilla, recomendada si la A falla): túnel HTTPS con `cloudflared` (instalable con `winget`), que da una URL https pública temporal. Documentar ambas con comandos exactos para Windows.
- La copia de seguridad (RNF-04) debe implementarse como script de Node que ejecute `pg_dump` (binario local de PostgreSQL) y copie la carpeta `storage/`; su programación diaria se documenta con el Programador de tareas de Windows.

### Estructura del repositorio

```
sigat/
├── backend/
│   ├── prisma/ (schema.prisma, migrations/, seed.ts)
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/            (login, usuarios, roles)
│   │   │   ├── catalogos/       (sedes, áreas, colaboradores, categorías)
│   │   │   ├── activos/         (activos, códigos, etiquetas QR, hoja de vida, importación)
│   │   │   ├── movimientos/     (asignaciones, devoluciones, traslados, actas, bajas)
│   │   │   ├── mantenimientos/  (preventivos, correctivos, alertas)
│   │   │   ├── contratos/       (proveedores, contratos de arrendamiento)
│   │   │   ├── verificacion/    (sesiones, lecturas, conciliación)
│   │   │   ├── indicadores/     (tablero, línea base, reportes, exportaciones)
│   │   │   └── auditoria/       (bitácora)
│   │   ├── shared/ (middlewares, permisos, errores, pdf, qr, correo, storage, cron)
│   │   └── app.ts / server.ts
│   └── tests/
├── frontend/
│   └── src/ (pages/admin, pages/campo, components, api, hooks)
├── data/legacy/inventario_ti_2025.xlsx   (generado por script, ver §11)
├── docs/
│   ├── manual-usuario.md
│   ├── manual-tecnico.md
│   ├── casos-de-prueba.md
│   ├── registro-desarrollo.md
│   └── capturas/            (capturas de pantalla para el informe)
├── storage/ (actas PDF y firmas; ignorado en git)
├── .env.example
└── README.md
```

---

## 3. Arquitectura

Tres capas (debe coincidir con la Figura 1 del informe):

1. **Presentación:** una sola aplicación React con dos experiencias:
   - **Escritorio (`/admin/...`):** administración, catálogos, reportes, tablero de indicadores.
   - **Campo (`/campo/...`):** interfaz móvil instalable (PWA) para escanear, ver hoja de vida, firmar actas y ejecutar verificaciones.
2. **Lógica:** API REST en Express con los módulos de la sección 2, más tres servicios transversales: **tareas programadas (alertas)**, **generador de PDF y códigos QR**, **bitácora de auditoría**.
3. **Datos y servicios:** PostgreSQL + almacenamiento de archivos (actas PDF y firmas) + correo SMTP.

Comunicación cliente-servidor por HTTPS con JSON.

---

## 4. Modelo de datos

Usa Prisma. Todas las tablas con `id` (UUID), `creadoEn`, `actualizadoEn` salvo que se indique lo contrario. Nombres en español.

### 4.1 Enumeraciones

- `Rol`: `ADMIN`, `COORDINADOR`, `TECNICO`, `CONSULTA`
- `EstadoActivo`: `DISPONIBLE`, `ASIGNADO`, `EN_MANTENIMIENTO`, `EN_TRANSITO`, `DADO_DE_BAJA`, `DEVUELTO_PROVEEDOR`
- `Propiedad`: `PROPIO`, `ARRENDADO`
- `TipoMovimiento`: `ASIGNACION`, `DEVOLUCION`, `TRASLADO_SALIDA`, `TRASLADO_RECEPCION`
- `TipoMantenimiento`: `PREVENTIVO`, `CORRECTIVO`
- `EstadoMantenimiento`: `PROGRAMADO`, `EJECUTADO`, `CANCELADO`
- `EstadoSolicitudBaja`: `PENDIENTE`, `APROBADA`, `RECHAZADA`
- `MotivoBaja`: `OBSOLESCENCIA`, `DANO_IRREPARABLE`, `PERDIDA`, `HURTO`, `DEVOLUCION_PROVEEDOR`
- `EstadoSesion`: `ABIERTA`, `CERRADA`
- `ResultadoLectura`: `ENCONTRADO`, `ENCONTRADO_CON_DIFERENCIA`, `OTRA_SEDE`, `NO_REGISTRADO`

### 4.2 Entidades (coinciden con la Tabla 6 del informe)

**Sede**: `codigo` (ITA/RIO/BEL/ENV, único), `nombre`, `direccion`, `ciudad`, `activa`.

**Area**: `nombre`, `sedeId`. Único por (`nombre`, `sedeId`).

**Colaborador**: `documento` (único), `nombres`, `apellidos`, `cargo`, `areaId`, `correo?`, `telefono?`, `activo` (estado laboral).

**Usuario**: `correo` (único), `hashContrasena`, `rol`, `colaboradorId` (único), `activo`, `ultimoAcceso?`.

**Categoria**: `nombre`, `prefijo` (3 letras, único: ESC, POR, TAB, TER, IMP, RED, SRV, RES), `frecuenciaMantenimientoDias` (nullable), `ultimoConsecutivo` (int, para generar códigos).

**Activo**: `codigo` (único, formato `ALT-{PREFIJO}-{0000}`, **inmutable**), `categoriaId`, `marca`, `modelo`, `serie?` (único cuando no es nulo), `especificaciones` (JSON: procesador, RAM, almacenamiento, SO, IMEI, MAC, etc.), `valorCompra?`, `fechaCompra?`, `fechaFinGarantia?`, `propiedad`, `contratoId?`, `estado`, `sedeId`, `areaId?`, `responsableId?` (colaborador), `requiereRevision` (bool; p. ej. serie incompleta en la migración), `observaciones?`.

**Proveedor**: `nit` (único), `razonSocial`, `contacto`, `correo`, `telefono`.

**ContratoArrendamiento**: `numero` (único), `proveedorId`, `fechaInicio`, `fechaFin`, `canonMensual`, `condicionesDevolucion` (texto), `activo` (bool).

**RecepcionArrendado**: estado documentado de cada equipo arrendado al recibirlo: `activoId`, `contratoId`, `fecha`, `estadoFisico`, `accesorios`, `observaciones`, `fotos` (rutas, opcional). Y su contraparte al devolver al proveedor (`DevolucionProveedor`) con los mismos campos.

**Movimiento**: `tipo`, `activoId`, `fecha`, `sedeOrigenId?`, `sedeDestinoId?`, `colaboradorOrigenId?`, `colaboradorDestinoId?`, `registradoPorId` (usuario), `trasladoId?` (agrupa salida y recepción), `observaciones?`. **No se edita ni se borra.**

**Acta**: `numero` (consecutivo legible, p. ej. `ACT-2026-00042`), `movimientoId` (único), `estadoEquipo`, `accesorios`, `observaciones`, `firmaReceptorRuta` (PNG), `nombreFirmante`, `documentoFirmante`, `pdfRuta`, `fechaFirma`. **Inmutable una vez firmada.**

**Mantenimiento**: `activoId`, `tipo`, `estado`, `fechaProgramada?`, `fechaEjecucion?`, `tecnicoId?` (usuario), `diagnostico?`, `actividades?`, `costo?`, `generadoAutomaticamente` (bool).

**SolicitudBaja**: `activoId`, `motivo`, `justificacion`, `solicitadaPorId`, `estado`, `resueltaPorId?`, `fechaResolucion?`, `comentarioResolucion?`.

**SesionVerificacion**: `sedeId`, `estado`, `inicio`, `fin?`, `creadaPorId`, `participantes` (relación N:M con usuarios), `totalEsperados`, `totalEncontrados`, `totalConDiferencia`, `totalFaltantes`, `totalOtraSede`, `totalNoRegistrados`, `indiceDiscrepancia` (decimal), `horasTecnico` (decimal). Los totales se calculan al cerrar.

**LecturaVerificacion**: `sesionId`, `codigoLeido`, `activoId?`, `resultado`, `detalleDiferencia?` (p. ej. "responsable diferente: …"), `leidoPorId`, `fecha`. Único por (`sesionId`, `codigoLeido`).

**EventoAuditoria**: `fecha`, `usuarioId?`, `accion` (CREAR/ACTUALIZAR/ELIMINAR_LOGICO/INICIAR_SESION/…), `entidad`, `entidadId`, `valoresAnteriores` (JSON), `valoresNuevos` (JSON), `ip?`. **Solo inserción**: impedir UPDATE/DELETE (a nivel de aplicación y, además, con un trigger de PostgreSQL en la migración).

**LineaBase**: valores del diagnóstico para comparar en el tablero: `indicador` (clave), `sedeId?`, `valor`, `unidad`, `fuente`, `fecha`. Semilla: ver §11.

**Parametro**: clave/valor de configuración (tolerancia de mantenimiento, días de anticipación de alertas, destinatarios de alertas, URL pública).

**Notificacion**: `usuarioId`, `tipo`, `mensaje`, `enlace`, `leida`, `fecha`.

---

## 5. Reglas de negocio

### 5.1 Código del activo y etiqueta QR
- Formato: `ALT-{PREFIJO_CATEGORIA}-{consecutivo de 4 dígitos}`, ej. `ALT-TAB-0042`. El consecutivo se toma de `Categoria.ultimoConsecutivo` dentro de una transacción.
- **El código nunca cambia** (no incluye sede ni responsable porque cambian con los traslados).
- El QR codifica la URL `{URL_PUBLICA}/a/{codigo}` con nivel de corrección **Q**. Los datos del activo **no** van en el QR.
- Etiqueta: **50 × 25 mm**, contenido: QR a la izquierda; a la derecha "DISTRIBUCIONES ALTOVALLE S.A.S.", el código en texto grande, "Activo tecnológico", "Escanee para ver su hoja de vida", "Si lo encuentra, repórtelo a TI".
- Impresión: PDF tamaño carta con cuadrícula de **3 columnas × 10 filas** (30 etiquetas por hoja), márgenes ajustables en parámetros. Por activo o por lote (filtros por sede/categoría o selección).
- La ruta `/a/{codigo}`: si el usuario tiene sesión, muestra la hoja de vida; si no, pide iniciar sesión y luego redirige. Nunca muestra datos sin autenticación.

### 5.2 Estados y transiciones del activo
| Desde | Acción | Hacia |
|---|---|---|
| DISPONIBLE | Asignar | ASIGNADO |
| ASIGNADO | Devolver | DISPONIBLE |
| DISPONIBLE / ASIGNADO | Enviar a mantenimiento | EN_MANTENIMIENTO |
| EN_MANTENIMIENTO | Registrar ejecución | estado anterior (DISPONIBLE o ASIGNADO) |
| DISPONIBLE | Iniciar traslado | EN_TRANSITO |
| EN_TRANSITO | Confirmar recepción | DISPONIBLE (en sede destino) |
| cualquiera excepto DADO_DE_BAJA | Baja aprobada | DADO_DE_BAJA |
| ARRENDADO en DISPONIBLE | Devolver al proveedor | DEVUELTO_PROVEEDOR |

- Un activo solo tiene un estado a la vez. Transiciones inválidas devuelven error 409 con mensaje claro.
- Para trasladar un activo asignado, primero se registra la devolución (o se ofrece hacerlo en el mismo flujo).
- Los activos dados de baja o devueltos no se eliminan: conservan su historia y salen de los listados por defecto (filtro "incluir retirados").

### 5.3 Movimientos y actas
- Toda asignación, devolución y traslado crea un `Movimiento` y un `EventoAuditoria`.
- **Asignación, devolución y recepción de traslado generan acta obligatoria**: quien recibe el equipo (o quien lo devuelve) firma en la pantalla del celular o del computador. En el traslado, el acta se firma en la sede destino al confirmar la recepción. Campos: estado del equipo, accesorios, observaciones, nombre y documento de quien firma.
- Al firmar se genera el **PDF del acta** (logo/nombre de la empresa, número de acta, fecha, datos del activo, de quien entrega y de quien recibe, estado, accesorios, observaciones, firma, pie con el código del activo) y se guarda en `storage/actas/`.
- Un movimiento sin acta firmada queda en estado "pendiente de firma" y no cambia el estado del activo hasta completarse.
- **Traslado:** la salida pone el activo EN_TRANSITO; la sede destino confirma la recepción (escaneando el QR o desde la lista de traslados pendientes). Ambos pasos generan movimiento; la recepción puede adjuntar observaciones sobre el estado.
- Corrección de errores: no se editan movimientos; se registra un movimiento inverso con observación "corrección de …".

### 5.4 Bajas
- Técnico o coordinador **solicita** la baja con motivo y justificación. Solo **COORDINADOR** (o ADMIN) la aprueba o rechaza. Al aprobar, el activo pasa a DADO_DE_BAJA; si estaba asignado, se exige primero la devolución (salvo motivo PERDIDA/HURTO, donde se registra la desvinculación automáticamente con observación).

### 5.5 Mantenimientos
- Cada categoría puede tener `frecuenciaMantenimientoDias`. El sistema programa automáticamente el siguiente preventivo al registrar la ejecución del anterior (o desde la fecha de compra/registro para el primero).
- **A tiempo** = ejecutado con `fechaEjecucion ≤ fechaProgramada + tolerancia` (parámetro, por defecto **3 días**).
- Correctivos se registran en cualquier momento y quedan en la hoja de vida.

### 5.6 Alertas (RF-09)
Tarea diaria a las **07:00 (America/Bogota)** que envía **un correo resumen** al coordinador y a los técnicos (destinatarios configurables) y crea notificaciones en la aplicación con:
- Mantenimientos preventivos que vencen en los próximos **7 días** y los vencidos.
- Garantías que vencen en los próximos **30 días**.
- Contratos de arrendamiento que vencen en los próximos **30 días**.
- Traslados en tránsito por más de **3 días**.
Los días de anticipación son parámetros. Debe existir un botón "Ejecutar revisión de alertas ahora" para ADMIN (útil para la demostración).

### 5.7 Verificación de inventario y conciliación (RF-07)
- Un técnico **abre una sesión** para una sede y agrega participantes. `inicio` = fecha/hora de apertura.
- Durante la sesión, en `/campo/verificacion/{id}`, cada escaneo crea una `LecturaVerificacion` (lecturas repetidas se ignoran con aviso). Retroalimentación inmediata: vibración/sonido y tarjeta de color según el resultado:
  - `ENCONTRADO`: el activo está registrado en esta sede.
  - `ENCONTRADO_CON_DIFERENCIA`: registrado en esta sede, pero el técnico marca "área o responsable diferente" (botón en la tarjeta) y escribe el detalle.
  - `OTRA_SEDE`: el activo existe pero está registrado en otra sede.
  - `NO_REGISTRADO`: código desconocido o equipo sin etiqueta (el técnico puede registrar una lectura manual describiendo el equipo).
- Al **cerrar la sesión** se calcula:
  - `esperados` = activos de la sede no retirados y no en tránsito al momento de abrir la sesión (congelar la lista al abrir).
  - `faltantes` = esperados sin lectura.
  - **Índice de discrepancia** = (faltantes + encontrados con diferencia) ÷ esperados × 100.
  - Sobrantes (OTRA_SEDE + NO_REGISTRADO) se reportan aparte (no entran al índice).
  - **Horas-técnico** = (fin − inicio en horas) × número de participantes.
- El resultado se muestra en pantalla y se exporta a PDF/Excel (HU-38), con listas detalladas de cada categoría y acciones sugeridas (ajustar ubicación, solicitar baja, registrar activo).
- Desde el resultado se puede **aplicar ajustes** individualmente (p. ej. actualizar la sede de un activo encontrado en otra sede), siempre dejando movimiento y auditoría.

### 5.8 Indicadores del tablero (RF-11)
Filtrables por sede y rango de fechas; cada uno se muestra junto a su **línea base** y la variación porcentual `(actual − base) ÷ base × 100`:
1. **Índice de discrepancia**: de la última sesión cerrada de la sede (y evolución histórica).
2. **Horas-técnico por verificación**: de la última sesión cerrada.
3. **Mantenimientos preventivos a tiempo (%)**: ejecutados a tiempo ÷ preventivos cuya fecha programada cae en el periodo.
4. **Movimientos con acta firmada (%)**: movimientos de asignación, devolución y recepción de traslado con acta firmada ÷ total de esos movimientos en el periodo.
5. Tarjetas adicionales: total de activos por estado, por sede y por categoría; mantenimientos vencidos; contratos por vencer; bajas del periodo.

*El "tiempo para ubicar un equipo" se mide manualmente en la prueba piloto (cronómetro), pero la búsqueda global (§8) debe permitir resolverlo en segundos.*

### 5.9 Auditoría (RF-13)
- Middleware/servicio que registra en `EventoAuditoria` toda creación, actualización, baja lógica, inicio de sesión (exitoso y fallido) y exportación.
- Guardar valores anteriores y nuevos. **Prohibido editar o borrar** eventos (trigger en BD que lance excepción ante UPDATE/DELETE).

---

## 6. Roles y permisos (coincide con la Tabla 7 del informe)

| Acción | ADMIN | COORDINADOR | TECNICO | CONSULTA |
|---|:-:|:-:|:-:|:-:|
| Gestionar usuarios y roles | Sí | No | No | No |
| Registrar y editar activos | Sí | Sí | Sí | No |
| Generar etiquetas QR | Sí | Sí | Sí | No |
| Asignar, trasladar y generar actas | Sí | Sí | Sí | No |
| Programar y registrar mantenimientos | Sí | Sí | Sí | No |
| Gestionar contratos de arrendamiento | Sí | Sí | No | No |
| Ejecutar verificaciones de inventario | Sí | Sí | Sí | No |
| Autorizar bajas de activos | Sí | Sí | No | No |
| Consultar tablero y reportes | Sí | Sí | Sí | Sí |
| Consultar la bitácora de auditoría | Sí | Sí | No | No |

Además: TECNICO puede *solicitar* bajas; CONSULTA puede ver activos y hojas de vida en modo lectura; solo ADMIN edita parámetros y catálogos de sedes/categorías. Implementar los permisos **en el backend** (middleware por ruta) y reflejarlos en el frontend (ocultar acciones no permitidas).

---

## 7. Requerimientos (idénticos a las Tablas 4 y 5 del informe)

### Funcionales
| Código | Requerimiento | Prioridad |
|---|---|---|
| RF-01 | Autenticar usuarios y controlar el acceso según su rol. | Alta |
| RF-02 | Registrar, editar y consultar activos con datos técnicos, valor, garantía, sede, área y responsable. | Alta |
| RF-03 | Generar un código único y una etiqueta QR imprimible por activo o por lote. | Alta |
| RF-04 | Escanear etiquetas desde el navegador del teléfono y abrir la hoja de vida del activo. | Alta |
| RF-05 | Registrar asignaciones y devoluciones con acta digital firmada en pantalla y exportable a PDF. | Alta |
| RF-06 | Registrar traslados entre sedes con estado en tránsito y confirmación de recepción. | Alta |
| RF-07 | Ejecutar sesiones de verificación por sede con conciliación automática de faltantes y sobrantes. | Alta |
| RF-08 | Programar mantenimientos preventivos y registrar mantenimientos correctivos. | Alta |
| RF-09 | Enviar alertas por correo sobre mantenimientos, garantías y contratos próximos a vencer. | Media |
| RF-10 | Administrar proveedores y contratos de arrendamiento con el estado de recepción de cada equipo. | Media |
| RF-11 | Mostrar un tablero con los indicadores de gestión del inventario. | Media |
| RF-12 | Exportar reportes de inventario, movimientos y mantenimientos a Excel y CSV. | Media |
| RF-13 | Registrar en una bitácora de auditoría toda creación, modificación o baja. | Alta |

### No funcionales
| Código | Atributo | Criterio verificable |
|---|---|---|
| RNF-01 | Seguridad | HTTPS; contraseñas con bcrypt (costo ≥ 10); JWT en cookie httpOnly; permisos por rol en backend; límite de intentos de inicio de sesión (5 por 15 min); cabeceras seguras (helmet); consultas parametrizadas (Prisma). |
| RNF-02 | Usabilidad | Interfaz adaptable al teléfono; desde el inicio de `/campo`, escanear un activo requiere **máximo 3 toques** (Inicio → Escanear → apuntar). Botones grandes (≥ 44 px), uso con una mano. |
| RNF-03 | Rendimiento | La hoja de vida se muestra en **< 2 s** tras el escaneo con red 4G. Medir y documentar (p. ej. con throttling "Fast 4G" de Chrome DevTools). Índices en BD sobre `codigo`, `serie`, `sedeId`, `responsableId`, `estado`. |
| RNF-04 | Disponibilidad | Script de **copia de seguridad diaria** (pg_dump + carpeta `storage/`) programable, y procedimiento de restauración documentado. |
| RNF-05 | Compatibilidad | Funciona en versiones recientes de Chrome para Android y Safari para iOS (probar escaneo en ambos si es posible). |
| RNF-06 | Mantenibilidad | Repositorio git con commits por HU; documentación OpenAPI en `/api/docs`; README con instalación; linters (ESLint + Prettier). |

---

## 8. Pantallas

### Escritorio (`/admin`)
- **Inicio de sesión.**
- **Tablero** (indicadores de §5.8, gráficos de barras línea base vs. actual, evolución del índice de discrepancia).
- **Búsqueda global** en la barra superior: por código, serie, marca/modelo o nombre/documento del responsable; resultados instantáneos.
- **Activos:** listado con filtros (sede, área, categoría, estado, propiedad, requiere revisión), paginación, crear/editar, acciones masivas (imprimir etiquetas, exportar).
- **Hoja de vida del activo:** datos técnicos, estado, sede/área/responsable, garantía, contrato (si es arrendado), línea de tiempo con todos los movimientos, actas (descargar PDF), mantenimientos y eventos de auditoría; botones de acción según estado y rol; botón "Imprimir etiqueta".
- **Importar inventario** (asistente de 3 pasos, ver §11).
- **Movimientos:** asignar, devolver, trasladar, traslados pendientes de recepción, historial, actas.
- **Mantenimientos:** calendario/lista (próximos, vencidos, ejecutados), registrar ejecución, registrar correctivo.
- **Contratos y proveedores:** CRUD, equipos asociados, recepción y devolución documentadas, vencimientos.
- **Verificaciones:** crear sesión, ver en curso, resultados y conciliación, exportar.
- **Bajas:** solicitudes pendientes (aprobar/rechazar), historial.
- **Catálogos:** sedes, áreas, colaboradores, categorías.
- **Usuarios** (solo ADMIN). **Parámetros** (solo ADMIN). **Bitácora** con filtros (usuario, entidad, acción, fechas).
- **Reportes/exportaciones** Excel y CSV.

### Campo (`/campo`, PWA)
- **Inicio**: botón grande "Escanear", accesos a "Verificación en curso", "Traslados por recibir", notificaciones.
- **Escáner**: cámara a pantalla completa, linterna si el dispositivo lo permite, campo para digitar el código manualmente.
- **Hoja de vida móvil** con acciones rápidas: asignar, devolver, trasladar, recibir traslado, registrar mantenimiento, reportar novedad.
- **Firma de acta**: resumen del movimiento + lienzo de firma + nombre/documento; confirmar.
- **Verificación**: contador de esperados/encontrados/faltantes en vivo, tarjeta de resultado por lectura, cerrar sesión con confirmación.

Diseño sobrio y profesional (colores neutros con un color de acento), tipografía legible, estados con colores consistentes, mensajes de error en español claro.

---

## 9. Plan de sprints e historias de usuario (coincide con la Tabla 8 del informe)

Cada HU tiene criterios de aceptación; se considera **terminada** cuando cumple sus criterios, tiene pruebas que pasan y está documentada. **Total: 39 HU (9 + 8 + 8 + 7 + 7).**

### Sprint 1 — Base del sistema, roles, registro de activos y migración (9 HU)
- **HU-01 (RF-01)** Como usuario, quiero iniciar sesión con correo y contraseña para acceder según mi rol. *CA:* credenciales inválidas → mensaje genérico; bloqueo temporal tras 5 intentos; cookie httpOnly; cierre de sesión.
- **HU-02 (RF-01)** Como administrador, quiero crear, editar y desactivar usuarios y asignarles un rol. *CA:* solo ADMIN; no se puede desactivar el último ADMIN; contraseña temporal y cambio obligatorio en el primer ingreso.
- **HU-03 (RF-02)** Como administrador, quiero gestionar sedes y áreas.
- **HU-04 (RF-02)** Como técnico, quiero gestionar colaboradores (documento único, área, estado laboral).
- **HU-05 (RF-02)** Como administrador, quiero gestionar categorías con su prefijo y frecuencia de mantenimiento.
- **HU-06 (RF-02)** Como técnico, quiero registrar un activo con sus datos técnicos, valor, garantía, propiedad, sede, área y responsable. *CA:* el código se genera automáticamente (ver HU-10, puede implementarse aquí la lógica base); serie única; validaciones.
- **HU-07 (RF-02)** Como usuario, quiero consultar el listado de activos con filtros y buscar por código, serie o responsable, y editar datos permitidos.
- **HU-08 (RF-02)** Como técnico, quiero importar el inventario desde la hoja de cálculo heredada, con vista previa, detección de duplicados y registros incompletos. *CA:* ver §11; reporte final con conteos.
- **HU-09 (RF-13)** Como coordinador, quiero que toda creación o modificación quede registrada automáticamente en la bitácora con valores anteriores y nuevos. *CA:* trigger que impide UPDATE/DELETE en la bitácora.

### Sprint 2 — Etiquetas QR, escaneo, hoja de vida y verificación (8 HU)
- **HU-10 (RF-03)** Como sistema, debo asignar a cada activo un código único e inmutable `ALT-XXX-0000`.
- **HU-11 (RF-03)** Como técnico, quiero imprimir etiquetas QR de un activo o de un lote en PDF (50 × 25 mm, 30 por hoja carta).
- **HU-12 (RF-04)** Como técnico, quiero escanear una etiqueta con la cámara del celular.
- **HU-13 (RF-04)** Como técnico, quiero digitar el código manualmente si la cámara no funciona o la etiqueta está dañada.
- **HU-14 (RF-04)** Como usuario, quiero ver la hoja de vida completa del activo tras escanearlo, en menos de 2 segundos.
- **HU-15 (RNF-02)** Como técnico, quiero instalar SIGAT en mi celular como aplicación (PWA) y usarla con una mano.
- **HU-16 (RF-07)** Como técnico, quiero abrir una sesión de verificación por sede y registrar lecturas escaneando.
- **HU-17 (RF-07)** Como coordinador, quiero cerrar la sesión y ver la conciliación (encontrados, con diferencia, faltantes, sobrantes, índice de discrepancia y horas-técnico).

### Sprint 3 — Asignaciones, traslados, actas y bajas (8 HU)
- **HU-18 (RF-05)** Como técnico, quiero asignar un activo disponible a un colaborador.
- **HU-19 (RF-05)** Como colaborador que recibe, quiero firmar el acta en la pantalla.
- **HU-20 (RF-05)** Como técnico, quiero que el acta se genere en PDF, quede archivada y pueda descargarse desde la hoja de vida.
- **HU-21 (RF-05)** Como técnico, quiero registrar la devolución de un activo con su estado y acta firmada.
- **HU-22 (RF-06)** Como técnico, quiero iniciar un traslado entre sedes (el activo queda en tránsito).
- **HU-23 (RF-06)** Como técnico de la sede destino, quiero confirmar la recepción escaneando el equipo, con acta firmada por quien recibe.
- **HU-24 (RF-05)** Como coordinador, quiero consultar el historial de movimientos y actas por activo y por colaborador.
- **HU-25 (RF-02)** Como técnico, quiero solicitar la baja de un activo, y como coordinador, aprobarla o rechazarla.

### Sprint 4 — Mantenimientos, alertas y arrendamientos (7 HU)
- **HU-26 (RF-08)** Como sistema, debo programar automáticamente los mantenimientos preventivos según la frecuencia de la categoría.
- **HU-27 (RF-08)** Como técnico, quiero registrar la ejecución de un preventivo o un correctivo con diagnóstico, actividades y costo.
- **HU-28 (RF-08)** Como coordinador, quiero ver los mantenimientos próximos, vencidos y ejecutados.
- **HU-29 (RF-09)** Como coordinador, quiero recibir un correo diario con mantenimientos, garantías, contratos y traslados por atender.
- **HU-30 (RF-10)** Como coordinador, quiero administrar proveedores.
- **HU-31 (RF-10)** Como coordinador, quiero registrar contratos de arrendamiento y documentar el estado de cada equipo al recibirlo.
- **HU-32 (RF-10)** Como coordinador, quiero registrar la devolución de equipos arrendados al proveedor con su estado documentado.

### Sprint 5 — Indicadores, reportes, bitácora y configuración (7 HU)
- **HU-33 (RF-11)** Como coordinador, quiero un tablero con los indicadores comparados con la línea base.
- **HU-34 (RF-11)** Como administrador, quiero registrar y editar los valores de línea base.
- **HU-35 (RF-12)** Como usuario, quiero exportar el inventario a Excel y CSV con los filtros aplicados.
- **HU-36 (RF-12)** Como usuario, quiero exportar movimientos y mantenimientos a Excel y CSV.
- **HU-37 (RF-13)** Como coordinador, quiero consultar la bitácora con filtros.
- **HU-38 (RF-07, RF-12)** Como coordinador, quiero exportar el resultado de una verificación a PDF y Excel.
- **HU-39 (RF-09)** Como administrador, quiero configurar parámetros (tolerancia, anticipación de alertas, destinatarios, URL pública).

---

## 10. API REST (resumen; documentar todo en OpenAPI)

Prefijo `/api`. Respuestas JSON; errores `{ error: { codigo, mensaje, detalles? } }`; paginación `?pagina=&tamano=`.

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/yo`, `POST /auth/cambiar-contrasena`
- `GET|POST /usuarios`, `PATCH /usuarios/:id`
- `GET|POST /sedes`, `GET|POST /areas`, `GET|POST /colaboradores`, `GET|POST /categorias` (+ `PATCH /:id`)
- `GET /activos` (filtros), `POST /activos`, `GET /activos/:id`, `PATCH /activos/:id`, `GET /activos/codigo/:codigo`, `GET /activos/:id/hoja-de-vida`
- `GET /buscar?q=`
- `POST /etiquetas/pdf` (lista de ids o filtros) → PDF
- `POST /importacion/vista-previa` (archivo) → análisis; `POST /importacion/confirmar`
- `POST /movimientos/asignacion`, `POST /movimientos/devolucion`, `POST /movimientos/traslado`, `POST /movimientos/traslado/:id/recepcion`, `GET /movimientos`
- `POST /actas/:movimientoId/firmar` (firma PNG base64 + datos), `GET /actas/:id/pdf`
- `POST /bajas`, `GET /bajas`, `POST /bajas/:id/aprobar`, `POST /bajas/:id/rechazar`
- `GET|POST /mantenimientos`, `POST /mantenimientos/:id/ejecutar`
- `GET|POST /proveedores`, `GET|POST /contratos`, `POST /contratos/:id/recepciones`, `POST /contratos/:id/devoluciones`
- `POST /verificaciones`, `GET /verificaciones/:id`, `POST /verificaciones/:id/lecturas`, `POST /verificaciones/:id/cerrar`, `GET /verificaciones/:id/reporte?formato=pdf|xlsx`, `POST /verificaciones/:id/ajustes`
- `GET /indicadores?sedeId=&desde=&hasta=`, `GET|PUT /lineas-base`
- `GET /exportar/:recurso?formato=xlsx|csv` (activos, movimientos, mantenimientos)
- `GET /auditoria` (filtros)
- `GET|PUT /parametros`, `POST /alertas/ejecutar`, `GET /notificaciones`, `POST /notificaciones/:id/leida`

---

## 11. Datos de prueba y migración

### 11.1 Semilla (`prisma/seed.ts`) — determinista
Usar `@faker-js/faker` con **semilla fija** (`faker.seed(2026)`) y locale `es` para que los datos sean siempre iguales.
- 4 sedes (§1) con áreas: Itagüí (Gerencia, Administrativa y Financiera, Comercial, Bodega, TI, Talento Humano, Compras), Rionegro (Bodega, Despachos), Bello (Sala comercial), Envigado (Sala comercial).
- ~280 colaboradores (96 con cargo "Asesor de preventa").
- 8 categorías con prefijos y frecuencias: ESC (180 días), POR (180), TAB (120), TER (120), IMP (90), RED (365), SRV (90), RES (365).
- **Usuarios de demostración** (contraseña inicial documentada en README, cambio obligatorio desactivado solo en entorno de desarrollo): `admin@altovalle.co` (ADMIN), `coordinador.ti@altovalle.co` (COORDINADOR), `tecnico1@altovalle.co` y `tecnico2@altovalle.co` (TECNICO), `contabilidad@altovalle.co` (CONSULTA).
- 2 proveedores de arrendamiento y 2 contratos.
- Líneas base (fuente: diagnóstico de diciembre de 2025):
  - Índice de discrepancia: global 10,8 %; Itagüí 10,7 %.
  - Horas-técnico por verificación: global 216; Itagüí 130.
  - Mantenimientos preventivos a tiempo: 54,2 %.
  - Tiempo para ubicar un equipo y su responsable: 35 minutos (referencia manual).
- **Por defecto la semilla NO carga activos**: los activos entran por la migración (§11.2), igual que ocurriría en la empresa. Ofrecer un script aparte `npm run seed:demo` que cargue los 436 activos directamente y algo de historia (movimientos y mantenimientos) solo para demostraciones.

### 11.2 Hoja de cálculo heredada y migración (HU-08)
Crear `scripts/generar-legacy.ts` que produzca `data/legacy/inventario_ti_2025.xlsx` simulando el archivo real de la empresa:
- **445 filas = 436 activos únicos + 9 filas duplicadas** (misma serie, con pequeñas diferencias de escritura).
- **23 registros con serie incompleta** (vacía o de menos de 6 caracteres).
- Composición y sedes exactamente como en §1 (262 en Itagüí). 52 marcados como arrendados.
- "Desorden" realista: nombres de sede inconsistentes (`Itagui`, `ITAGÜÍ`, `sede ppal`), fechas en formatos mixtos, responsables escritos con variaciones, columnas con espacios.
- Columnas: `Tipo, Marca, Modelo, Serie, Sede, Área, Responsable, Fecha compra, Valor, Garantía hasta, Propio/Arrendado, Observaciones`.

El asistente de importación:
1. **Carga y vista previa:** lee el archivo, normaliza sedes/categorías/fechas, empareja responsables con colaboradores (coincidencia aproximada con confirmación).
2. **Análisis:** muestra filas válidas, **duplicadas** (por serie normalizada) y **con serie incompleta** (se importan con `requiereRevision = true`), responsables no encontrados.
3. **Confirmación:** crea los activos con código nuevo y registra en la bitácora. Muestra y guarda un **reporte de migración** (filas leídas, duplicadas descartadas, importadas, marcadas para revisión).

Resultado esperado con el archivo generado: 445 leídas, 9 duplicadas descartadas, 436 importadas, 23 para revisión. **Registrar el resultado real en `docs/registro-desarrollo.md`.**

---

## 12. Pruebas

- **Backend:** Vitest + Supertest con la base de datos de prueba `sigat_test` (se limpia antes de cada ejecución). Cubrir: permisos por rol (matriz completa de §6), transiciones de estado válidas e inválidas, generación de códigos concurrente, conciliación e índice de discrepancia, horas-técnico, cumplimiento de mantenimientos con tolerancia, alertas, inmutabilidad de bitácora y actas, importación con el archivo heredado.
- **Extremo a extremo (Playwright):** (1) iniciar sesión → registrar activo → imprimir etiqueta; (2) asignar → firmar acta → descargar PDF; (3) trasladar → recibir; (4) sesión de verificación completa con lecturas simuladas → cierre → índice correcto.
- **`docs/casos-de-prueba.md`:** tabla con `ID | HU | Descripción | Datos | Resultado esperado | Resultado 1.ª ejecución (Aprobado/Fallido) | Corrección aplicada | Resultado final`. **Registrar honestamente los fallos de la primera ejecución** (el informe reporta estas cifras).
- Medir RNF-03 (tiempo de carga de hoja de vida) y documentar el método y el resultado.

---

## 13. Documentación que se debe entregar

1. **README.md (comandos para Windows/PowerShell):** requisitos, instalación paso a paso (PostgreSQL y Mailpit en Windows, variables de entorno, migraciones, semilla, generación del archivo heredado), ejecución en desarrollo, cómo probar desde el celular con HTTPS, usuarios de demostración, comandos de pruebas, respaldo y restauración.
2. **docs/manual-usuario.md:** por rol, con capturas de pantalla de cada flujo (guardar en `docs/capturas/`).
3. **docs/manual-tecnico.md:** arquitectura, modelo de datos (diagrama entidad-relación en Mermaid), decisiones de diseño, seguridad, despliegue, respaldo.
4. **OpenAPI** en `/api/docs`.
5. **docs/registro-desarrollo.md** (se actualiza al cierre de cada sprint) con:
   - HU planeadas vs. terminadas por sprint (y fechas).
   - Casos de prueba diseñados, aprobados en la 1.ª ejecución, fallidos, fallas encontradas y cómo se corrigieron.
   - Resultado de la migración (§11.2).
   - Resultado de la medición de RNF-03.
   - Dificultades técnicas y decisiones tomadas.
   - Lista de capturas de pantalla generadas para el informe.

**Capturas mínimas para el informe** (en `docs/capturas/`): tablero de indicadores, listado de activos, hoja de vida (escritorio y celular), escáner en el celular, firma de acta, PDF del acta, hoja de etiquetas QR, sesión de verificación en curso, resultado de conciliación, calendario de mantenimientos, correo de alertas (Mailpit), contrato con equipos arrendados, bitácora, asistente de importación con su reporte.

---

## 14. Definición de terminado (por sprint)

- Todas las HU del sprint cumplen sus criterios de aceptación.
- Pruebas nuevas y existentes pasan (`npm test` en backend y frontend; Playwright si aplica).
- Migraciones de Prisma aplicadas y semilla funcionando desde cero.
- Lint sin errores.
- `docs/registro-desarrollo.md` y documentación actualizados.
- Commit(s) con referencia a las HU (`feat(HU-18): asignación de activos`).
- Resumen para el usuario: qué se hizo, cómo probarlo, qué decisiones se tomaron.

---

## 15. Fuera de alcance

- Funcionamiento sin conexión para firmar actas (queda como mejora futura).
- Lectura por radiofrecuencia (RFID) o NFC.
- Descubrimiento automático de equipos en la red o agentes instalados en los equipos.
- Integración directa con el sistema contable (se deja la API lista para una etapa posterior).
- Gestión de dispositivos móviles (MDM) para localizar o borrar tabletas.
- Aplicaciones nativas publicadas en tiendas.
