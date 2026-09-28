# SIGAT — Convenciones del proyecto

Sistema Integral de Gestión de Activos Tecnológicos con identificación QR (Distribuciones Altovalle S.A.S., caso académico). Práctica Empresarial de Yoiser Stiven Agualimpia Dávila (Uniremington).

**Fuente de verdad: `SIGAT_SPEC.md`.** Léela antes de cambiar algo. El software debe coincidir con el informe académico.

## Reglas de trabajo (§0 de la especificación)

1. **No cambiar sin consultar al usuario:** stack, nombres de módulos, roles (ADMIN, COORDINADOR, TECNICO, CONSULTA) ni códigos RF/RNF/HU. Si algo no es viable, explicar por qué y proponer la alternativa más cercana.
2. **Un sprint a la vez** (§9), en orden. No adelantar funcionalidades de sprints siguientes.
3. **Al cerrar cada sprint:** ejecutar todas las pruebas; actualizar `docs/registro-desarrollo.md` y `docs/casos-de-prueba.md` con resultados reales, **incluidos los fallos de la 1.ª ejecución**; hacer commits citando cada HU (`feat(HU-18): …`); **detenerse**, explicar en lenguaje sencillo qué se hizo, cómo probarlo en Windows y qué decisiones se tomaron, y esperar la aprobación.
4. **Trazabilidad:** cada HU se rastrea en commits, pruebas (ID `CP-xx [HU-xx]` en el nombre del caso) y en el registro de desarrollo.
5. **Métricas reales, sin maquillar** (§13).
6. **Todo lo que ve el usuario final va en español (Colombia).** Dominio en español (activo, sede, colaborador…); lo técnico puede ir en inglés.
7. **Nada de Docker.** PostgreSQL nativo en Windows; Mailpit como ejecutable.

## Entorno del usuario

- Windows 11, VS Code, terminal **PowerShell**. Node **26** (Current; el código es compatible con 22/24 LTS, `engines >=22`), npm 11, git.
- PostgreSQL **18** nativo (servicio `postgresql-x64-18`, puerto 5432, usuario `postgres`). `psql` no está en el PATH: `C:\Program Files\PostgreSQL\18\bin\psql.exe`.
- Los scripts deben ser multiplataforma: scripts de npm o Node/TS. No usar `.sh`, `rm -rf` ni `export`. Usar `cross-env` y `path.join`.
- La red de npm es lenta (la instalación completa tardó 26 min): evitar reinstalar sin necesidad.
- En PowerShell 5.1, `Set-Content`/`Get-Content` dañan el UTF-8: editar archivos con las herramientas de edición, no con PowerShell.
- En bash, un texto con comillas invertidas (`) dentro de `node -e "..."` se ejecuta como comando: escribir ese contenido con la herramienta Write, nunca con heredocs ni `-e`.
- No modificar archivos del proyecto mientras corren las pruebas E2E: leen `package.json` y el código al arrancar sus servidores.
- El equipo es lento cuando está cargado: las E2E completas tardan de 10 a 15 min; lanzarlas en segundo plano.
- Al detener una tarea en segundo plano, verificar que no queden procesos `node` huérfanos consumiendo CPU.
- Después de `npx prisma migrate dev`, ejecutar `npx prisma generate` si TypeScript no reconoce las tablas nuevas (con `--create-only` + migrate no siempre se regenera).
- **Reiniciar la base de desarrollo `sigat` requiere la autorización explícita del usuario cada vez** (Prisma lo exige).

## Stack (§2, obligatorio)

- Backend: Node + **Express 5** + TypeScript (ESM, `module: NodeNext`, imports con `.js`), **Prisma 7** con `@prisma/adapter-pg` (cliente generado en `backend/src/generated/prisma`, configuración en `backend/prisma.config.ts`), zod 4 (mensajes en español), bcrypt (costo 12; mínimo 10), JWT en cookie `sigat_sesion` httpOnly + secure + sameSite=strict, helmet, multer, exceljs, swagger-ui-express (`/api/docs`).
- Frontend: **React 18** + Vite 7 + TypeScript, React Router 7 (`react-router`), TanStack Query 5, Tailwind CSS 4 (`@tailwindcss/vite`).
- Pruebas: Vitest + Supertest (backend, base `sigat_test`), Vitest + Testing Library + happy-dom (frontend), Playwright (E2E, puertos propios 3100/5174 contra `sigat_test`).
- En uso desde el Sprint 2: qrcode (nivel Q), pdfkit, html5-qrcode (carga diferida), vite-plugin-pwa.
- En uso desde el Sprint 3: signature_pad (firma en pantalla). Actas en `storage/actas/`, firmas en `storage/firmas/`.
- En uso desde el Sprint 4: nodemailer (SMTP en `.env`, Mailpit por defecto; si falla, `.eml` en `storage/correos/`) y node-cron (07:00 `America/Bogota`, `ALERTAS_DIARIAS=false` lo desactiva). Pruebas con `SMTP_DESACTIVADO=true`. Fotos de arrendamiento en `storage/arrendamiento/`.
- En uso desde el Sprint 5: recharts (tablero; paleta validada #c2710c línea base / #0d9488 actual). Exportaciones en `indicadores/tabla.ts` (Excel y CSV con `;` + BOM). Respaldo: `npm run respaldo` / `npm run restaurar` (carpeta `respaldos/`, ignorada en git).
- Parámetros de configuración en la tabla `Parametro` (`src/shared/parametros.ts`); se consultan o cambian con `npm run parametro -- CLAVE valor`.
- Rendimiento (RNF-03): la hoja de vida se precarga al leer el código (`useAbrirHojaDeVida`) y las pantallas se cargan de forma diferida (`React.lazy`). La prueba E2E-07 mide con el reloj de la página y el perfil «Fast 4G».

## Estructura

```
backend/
  prisma/ schema.prisma, migrations/, seed.ts, datos/ (catálogos y generadores deterministas, faker.seed 2026)
  scripts/ db-setup.ts, generar-legacy.ts, seed-demo.ts, reiniciar-base-pruebas.ts
  src/modules/<módulo>/ *.rutas.ts, *.servicio.ts  (auth, catalogos, activos, auditoria, …)
  src/shared/ config, prisma (cliente + bloqueo de la bitácora), errores, permisos (MATRIZ_PERMISOS), sesion, validar, texto, openapi
  tests/ *.test.ts (Vitest + Supertest)
frontend/src/ api/ (cliente, tipos), components/, hooks/, lib/, pages/ (admin/, luego campo/)
frontend/e2e/ Playwright
data/legacy/inventario_ti_2025.xlsx (generado, determinista)
docs/ registro-desarrollo.md, casos-de-prueba.md, manual-tecnico.md, manual-usuario.md, capturas/
storage/ (versionado: actas, firmas, correos e importaciones de prueba del caso académico)
```

## Convenciones de código

- Rutas por módulo con `Router()`; permisos con `requiereSesion` + `requierePermiso('<permiso>')`. La matriz está en `src/shared/permisos.ts` (Tabla 7); el frontend la recibe en `GET /auth/yo` y oculta acciones con `useSesion().puede()`.
- Errores: lanzar `ErrorApp` (o `conflicto`, `noEncontrado`, `solicitudInvalida`) con mensajes en español. Formato de respuesta: `{ error: { codigo, mensaje, detalles? } }`. Las transiciones inválidas devuelven 409.
- **Toda creación o modificación va en `prisma.$transaction` junto con `registrarEvento()`** (bitácora, RF-13), guardando valores anteriores y nuevos con `diferencias()`. La bitácora es de solo inserción: la extensión de Prisma lo impide en la aplicación y un trigger lo impide en la base.
- En zod: los `.default()` van **solo** en los esquemas de creación. En zod 4, `.partial()` aplica los valores por defecto y un PATCH sobrescribiría campos.
- Código del activo `ALT-{PREFIJO}-{0000}`: se reserva con `reservarCodigos()` (UPDATE atómico del consecutivo). Es inmutable. La serie se guarda normalizada (mayúsculas, sin espacios ni signos) y es única.
- Sede, responsable y estado del activo **no** se editan por PATCH: cambian mediante movimientos (Sprint 3), mantenimientos o la devolución al proveedor (Sprint 4). El contrato se asocia con la recepción documentada.
- Mantenimientos: todo activo vigente con frecuencia tiene un preventivo PROGRAMADO (`programarPreventivosFaltantes()`, idempotente). «A tiempo» se calcula al consultar.
- Fechas sin hora: `@db.Date`, entrada `AAAA-MM-DD`.
- Formato de código: Prettier (`npm run format`) y ESLint (`npm run lint`), sin errores.

## Comandos (PowerShell, desde `C:\Users\DELL\SIGAT`)

```powershell
npm install                 # dependencias (workspaces backend y frontend)
npm run db:setup            # crea sigat y sigat_test, migra y ejecuta la semilla
npm run dev                 # API :3000 + web :5173 (proxy /api)
npm run legacy:generar      # regenera data/legacy/inventario_ti_2025.xlsx
npm run seed:demo           # 436 activos directos (solo demostración, base sin activos)
npm test                    # pruebas backend + frontend
npm run test:e2e            # Playwright (necesita: npx playwright install chromium)
npm run lint ; npm run format
cd backend ; npx prisma migrate dev --name <nombre>   # nueva migración
```

## Estado

- Sprint 1 (HU-01 a HU-09): terminado y **aprobado** por el usuario el 2026-09-25.
- Sprint 2 (HU-10 a HU-17): terminado y **aprobado** por el usuario el 2026-09-25.
- Sprint 3 (HU-18 a HU-25): terminado y **aprobado** por el usuario el 2026-09-25.
- Sprint 4 (HU-26 a HU-32): terminado y **aprobado** por el usuario el 2026-09-26.
- Sprint 5 (HU-33 a HU-39: tablero de indicadores, líneas base, exportaciones, bitácora, reporte de verificación y parámetros; además respaldo RNF-04 y búsqueda global): terminado y **aprobado** por el usuario el 2026-09-27. Con él se completan las 39 HU: **proyecto terminado**.
- Próximos IDs de prueba: CP-124 y E2E-19.
- Revisión final (26/09/2026): 141 casos aprobados (backend 108, frontend 15, E2E 18). iPhone probado por el usuario (RNF-05); el tiempo para ubicar un equipo no se medirá. La captura de Mailpit ya está (`docs/capturas/correo-alertas-mailpit.png`; Mailpit del usuario en `C:\Users\DELL\Downloads\mailpit.exe`).
- La matriz de permisos debe ser exactamente la Tabla 7 (CP-15 lo verifica): no agregar permisos nuevos sin consultar. El 27/09/2026 el usuario aprobó la fila «Consultar la bitácora de auditoría» (`auditoria:ver`: ADMIN y COORDINADOR).


