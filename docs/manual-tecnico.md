# Manual técnico — SIGAT

> Versión del Sprint 1. Se amplía al cierre de cada sprint.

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

## 2. Modelo de datos (Sprint 1)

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
```

- Todas las tablas tienen `id` UUID, `creadoEn` y `actualizadoEn`, salvo `EventoAuditoria`, que tiene `fecha`.
- Índices exigidos por RNF-03: `codigo` y `serie` (únicos), `sedeId`, `responsableId` y `estado`, además de `categoriaId`.
- Migraciones versionadas en `backend/prisma/migrations/`. La del Sprint 1 (`20260925120152_sprint1_base`) incluye el trigger de la bitácora.
- Las entidades de los sprints siguientes se agregarán con nuevas migraciones.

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

## 4. Seguridad (RNF-01)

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

## 5. Emparejamiento de responsables en la importación

1. **Exacto:** las mismas palabras en cualquier orden, sin tildes ni mayúsculas («PEREZ GOMEZ JUAN» = «Juan Pérez Gómez»). Se vincula automáticamente.
2. **Aproximado:** similitud entre 0 y 1. Cada palabra se compara con la más parecida del otro nombre mediante la distancia de Levenshtein (acepta errores de digitación) y se penalizan las palabras que faltan o sobran. Se muestran hasta 5 candidatos con similitud ≥ 0,55.
3. **Preselección:** solo si el mejor candidato tiene similitud ≥ 0,75 y le saca al menos 0,05 al segundo. Si no, la coincidencia se marca «Dudosa» y el usuario debe elegir. Esta regla nació de una falla real de la migración (ver `registro-desarrollo.md`).
4. **No encontrado:** el activo queda sin responsable y el nombre original se guarda en las observaciones.

## 6. Pruebas

- `backend/tests/`: Vitest + Supertest sobre `sigat_test`. `tests/preparar-base.ts` migra, vacía (TRUNCATE) y siembra la base antes de cada ejecución. Los archivos corren en serie porque comparten la base.
- `frontend/src/**/*.test.tsx`: Vitest + Testing Library + happy-dom.
- `frontend/e2e/`: Playwright. Levanta su propia API (3100, contra `sigat_test`) y su propio Vite (5174).

## 7. Despliegue y respaldo

Se documentan en sprints posteriores (RNF-04: `pg_dump` + copia de `storage/` con el Programador de tareas de Windows).
