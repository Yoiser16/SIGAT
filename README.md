# SIGAT — Sistema Integral de Gestión de Activos Tecnológicos

Gestión del ciclo de vida de los activos tecnológicos de **Distribuciones Altovalle S.A.S.** (empresa ficticia con fines académicos) con identificación por etiqueta QR.
Proyecto de Práctica Empresarial — Ingeniería de Sistemas, Uniremington. Autor: Yoiser Stiven Agualimpia Dávila.

> **Estado:** los 5 sprints están terminados (39 de 39 historias de usuario): base del sistema, roles, activos y migración; etiquetas QR, escaneo, hoja de vida, PWA y verificación de inventario; asignaciones, devoluciones y traslados con actas firmadas en pantalla, y bajas; mantenimientos, alertas por correo y contratos de arrendamiento; tablero de indicadores, exportaciones a Excel, CSV y PDF, bitácora, parámetros y respaldo.

Todos los comandos de este documento son para **PowerShell en Windows** (terminal integrada de VS Code). **No se usa Docker.**

---

## 1. Requisitos

| Programa | Versión | Cómo verificar |
|---|---|---|
| Node.js | 22 o 24 LTS (probado también en 26) | `node --version` |
| npm | 10 o superior | `npm --version` |
| Git | cualquiera reciente | `git --version` |
| PostgreSQL | 16 o superior (probado en 18) | ver §2 |

Si falta Node.js: `winget install OpenJS.NodeJS.LTS`. Si falta Git: `winget install Git.Git`. Cierre y vuelva a abrir VS Code después de instalar.

**Si PowerShell muestra «No se puede cargar el archivo …\npm.ps1 porque la ejecución de scripts está deshabilitada»:** Windows bloquea los scripts de PowerShell por defecto. Permítalos solo para su usuario (una sola vez, no requiere administrador) y vuelva a abrir la terminal:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Si prefiere no cambiar esa configuración, use `npm.cmd` en lugar de `npm` en todos los comandos (por ejemplo, `npm.cmd run dev`).

## 2. Instalar PostgreSQL en Windows

1. Descargue el instalador oficial de <https://www.postgresql.org/download/windows/> (enlace *Download the installer*, de EDB) y ejecútelo.
2. Deje marcados los componentes **PostgreSQL Server**, **pgAdmin 4** y **Command Line Tools**. Stack Builder no es necesario.
3. Defina la **contraseña del usuario `postgres`** y anótela: la usará en el archivo `.env`.
4. Puerto: **5432** (el predeterminado). Configuración regional: la predeterminada o *Spanish, Colombia*.
5. Al terminar, verifique que el servicio esté corriendo:
   ```powershell
   Get-Service postgresql*
   ```
   Debe aparecer con estado `Running`. Si no: `Start-Service postgresql-x64-18` (cambie `18` por su versión).
6. **(Opcional) Agregar `psql` al PATH** para usarlo desde cualquier terminal. SIGAT no lo necesita, porque crea las bases con Node:
   ```powershell
   [Environment]::SetEnvironmentVariable('Path', $env:Path + ';C:\Program Files\PostgreSQL\18\bin', 'User')
   ```
   Cierre y vuelva a abrir la terminal, y pruebe con `psql --version`.

No hace falta crear las bases `sigat` y `sigat_test` a mano: `npm run db:setup` las crea. Si prefiere hacerlo en pgAdmin: clic derecho en *Databases* → *Create* → *Database…* → nombre `sigat` (repita con `sigat_test`).

## 3. Instalación del proyecto

```powershell
cd C:\Users\DELL\SIGAT          # carpeta del proyecto
npm install                     # instala backend y frontend (puede tardar varios minutos)
Copy-Item backend\.env.example backend\.env
notepad backend\.env            # reemplace CAMBIAR por la contraseña de postgres y cambie JWT_SECRETO
npm run db:setup                # crea sigat y sigat_test, aplica migraciones y carga la semilla
```

`npm run db:setup` deja la base con 4 sedes, 11 áreas, 8 categorías, 280 colaboradores, 5 usuarios de demostración, 2 proveedores, 2 contratos y las líneas base del diagnóstico. **No carga activos**: estos entran con la importación del inventario heredado (§5), igual que ocurriría en la empresa.

## 4. Ejecutar en desarrollo

```powershell
npm run dev
```

- Aplicación: <http://localhost:5173>
- API: <http://localhost:3000/api> (el frontend la usa por medio del proxy `/api`, por el mismo origen)
- Documentación de la API (Swagger): <http://localhost:3000/api/docs>

Para detener, presione `Ctrl + C` en la terminal.

### Usuarios de demostración

Contraseña inicial de todos: **`Altovalle2026*`** (variable `CONTRASENA_DEMO`). En desarrollo no se exige cambiarla; en producción sí.

| Correo | Rol |
|---|---|
| admin@altovalle.co | Administrador |
| coordinador.ti@altovalle.co | Coordinador de TI |
| tecnico1@altovalle.co | Técnico de soporte |
| tecnico2@altovalle.co | Técnico de soporte |
| contabilidad@altovalle.co | Consulta |

## 5. Inventario heredado y migración

El archivo `data/legacy/inventario_ti_2025.xlsx` simula la hoja de cálculo que la empresa usaba antes de SIGAT: 445 filas (436 activos más 9 duplicados), 23 series incompletas y datos escritos de muchas formas. Es determinista y ya viene en el repositorio. Para regenerarlo:

```powershell
npm run legacy:generar
```

Para migrarlo: inicie sesión como técnico, coordinador o administrador → **Importar inventario** → cargue el archivo → revise el análisis → **Confirmar**. Resultado esperado: 445 leídas, 9 duplicadas descartadas, 436 importadas, 23 marcadas para revisión.

Solo para demostraciones rápidas, sin pasar por el asistente, se pueden cargar los 436 activos directamente (requiere una base sin activos):

```powershell
npm run seed:demo
```

### Volver a empezar con una base limpia

```powershell
cd backend
npx prisma migrate reset --force     # BORRA la base sigat y vuelve a aplicar las migraciones
npx tsx --env-file=.env prisma/seed.ts
cd ..
```

## 6. Pruebas

```powershell
npm test                             # backend (Vitest + Supertest sobre sigat_test) y frontend (Vitest)
npx playwright install chromium      # solo la primera vez (descarga el navegador de pruebas)
npm run test:e2e                     # extremo a extremo (Playwright)
npm run lint                         # ESLint
```

- Las pruebas del backend y las E2E usan **solo la base `sigat_test`**, que se vacía y se vuelve a sembrar en cada ejecución. Nunca tocan `sigat`.
- Las E2E levantan su propia API (puerto 3100) y su propio frontend (puerto 5174): pueden correr aunque `npm run dev` esté abierto. Guardan capturas en `docs/capturas/`.
- Resultados detallados: `docs/casos-de-prueba.md`.

## 7. Probar desde el celular (cámara)

Los navegadores solo permiten usar la cámara en conexiones seguras (HTTPS); `http://localhost` cuenta como seguro solo en el mismo computador. Para usar el celular hay dos opciones. **Si la A falla, use la B.**

### Opción B (recomendada, la más sencilla): túnel HTTPS con cloudflared

Crea una dirección `https://….trycloudflare.com` temporal que apunta a su computador. No necesita certificados ni tocar el firewall, y el celular puede estar en cualquier red.

```powershell
winget install Cloudflare.cloudflared       # una sola vez; luego cierre y abra la terminal
npm run dev                                 # terminal 1: SIGAT
cloudflared tunnel --url http://localhost:5173   # terminal 2
```

La terminal 2 muestra una línea como `https://palabras-al-azar.trycloudflare.com`. Ábrala en el celular e inicie sesión. La dirección cambia cada vez que se inicia el túnel.

### Opción A: certificado local con mkcert (celular y computador en la misma red Wi-Fi)

1. Instale mkcert y cree la autoridad certificadora local (una sola vez):
   ```powershell
   winget install FiloSottile.mkcert
   mkcert -install
   ```
2. Averigüe la IP del computador en la red Wi-Fi (línea «Dirección IPv4» del adaptador Wi-Fi, por ejemplo `192.168.1.50`):
   ```powershell
   ipconfig
   ```
3. Genere el certificado (cambie la IP por la suya). Vite lo usa automáticamente si existe:
   ```powershell
   New-Item -ItemType Directory -Force frontend\certs
   mkcert -cert-file frontend\certs\cert.pem -key-file frontend\certs\key.pem localhost 127.0.0.1 192.168.1.50
   ```
4. Permita el puerto 5173 en el Firewall de Windows. Abra PowerShell **como administrador** y ejecute (la red Wi-Fi debe estar marcada como *Privada*):
   ```powershell
   New-NetFirewallRule -DisplayName "SIGAT (Vite 5173)" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
   ```
5. Inicie SIGAT publicado en la red y abra `https://192.168.1.50:5173` en el celular:
   ```powershell
   npm run dev:celular
   ```
6. **Confiar en el certificado en el celular.** Primero ubique el archivo `rootCA.pem`: `mkcert -CAROOT` muestra la carpeta. Luego:
   - **Android:** copie `rootCA.pem` al celular → *Ajustes → Seguridad → Más ajustes de seguridad → Cifrado y credenciales → Instalar un certificado → Certificado de CA* → elija el archivo.
   - **iPhone:** envíese `rootCA.pem` (correo o AirDrop) y ábralo → *Ajustes → Perfil descargado → Instalar*. Luego *Ajustes → General → Información → Ajustes de confianza de certificados* y active mkcert.

### Instalar SIGAT como aplicación (PWA)

Con la dirección HTTPS abierta en el celular:
- **Chrome (Android):** en el inicio de campo aparece el botón **Instalar SIGAT en este celular** (o menú ⋮ → *Instalar aplicación*).
- **Safari (iPhone):** *Compartir → Agregar a inicio*.

La aplicación abre directamente en el inicio de campo (`/campo`). Desde ahí, escanear un equipo toma un toque: **Escanear** y apuntar.

### Etiquetas y cámara nativa del celular

El QR de cada etiqueta contiene `{URL_PUBLICA}/a/{código}`. Dentro de SIGAT (botón **Escanear**) cualquier etiqueta funciona, sin importar esa dirección. Para que la **cámara normal del celular** abra la etiqueta, `URL_PUBLICA` debe ser la dirección con la que se accede desde el celular, **antes de imprimir** las etiquetas:

```powershell
npm run parametro                                               # ver los parámetros actuales
npm run parametro -- URL_PUBLICA https://palabras-al-azar.trycloudflare.com
```

## 8. Correo de alertas (Mailpit o Gmail)

Todos los días a las 7:00 a. m. (hora de Colombia) SIGAT envía un correo resumen de alertas. El administrador también puede enviarlo en cualquier momento desde **Mantenimientos → Ejecutar revisión de alertas ahora**. Si no hay un servidor de correo, el mensaje **no se pierde**: queda guardado como archivo `.eml` en `storage\correos\` (se abre con doble clic en Outlook o en Correo de Windows).

### Opción recomendada para probar: Mailpit (bandeja de correo local, sin Docker)

1. Descargue `mailpit-windows-amd64.zip` de <https://github.com/axllent/mailpit/releases/latest> y descomprímalo, por ejemplo, en `C:\mailpit`.
2. En una terminal aparte:
   ```powershell
   C:\mailpit\mailpit.exe
   ```
   Si Windows pregunta por el firewall, basta con permitir las redes privadas.
3. Con `npm run dev` corriendo, ejecute la revisión de alertas y abra <http://localhost:8025>: ahí aparece el correo. SIGAT ya viene configurado para Mailpit (`localhost:1025`); no hay que cambiar nada.

### Opción real: Gmail

Requiere una cuenta con verificación en dos pasos y una **contraseña de aplicación** (<https://myaccount.google.com/apppasswords>). Agregue a `backend\.env` y reinicie `npm run dev`:

```
SMTP_HOST="smtp.gmail.com"
SMTP_PUERTO=465
SMTP_USUARIO="su.cuenta@gmail.com"
SMTP_CONTRASENA="la contraseña de aplicación de 16 letras"
SMTP_REMITENTE="SIGAT Altovalle <su.cuenta@gmail.com>"
```

Los destinatarios se cambian con `npm run parametro -- DESTINATARIOS_ALERTAS "correo1@dominio.co, correo2@dominio.co"`. Los días de anticipación son los parámetros `ALERTA_MANTENIMIENTO_DIAS`, `ALERTA_GARANTIA_DIAS`, `ALERTA_CONTRATO_DIAS` y `ALERTA_TRANSITO_DIAS`.

## 9. Copia de seguridad y restauración (RNF-04)

```powershell
npm run respaldo                                  # crea respaldos\AAAA-MM-DD_HHmm\ (base + storage)
npm run restaurar                                 # lista los respaldos disponibles
npm run restaurar -- 2026-09-26_0700              # restaura (pide escribir SI para confirmar)
```

- Cada respaldo contiene `sigat.dump` (base completa, `pg_dump`), la carpeta `storage` (actas, firmas, fotos y correos) y `respaldo.json`. Se conservan los últimos 14. Cambie la carpeta con `RUTA_RESPALDOS` en `backend\.env`.
- **Antes de restaurar, detenga SIGAT** (`Ctrl + C` en `npm run dev`). La restauración reemplaza la base y `storage`; la carpeta `storage` anterior se conserva con otro nombre.
- `pg_dump.exe` se busca en `C:\Program Files\PostgreSQL\<versión>\bin`. Si PostgreSQL está en otra carpeta, defina `PG_BIN` en `backend\.env`.

**Programarlo todos los días (Programador de tareas de Windows)**, en PowerShell (una sola vez):

```powershell
$accion = New-ScheduledTaskAction -Execute "npm.cmd" -Argument "run respaldo" -WorkingDirectory "C:\Users\DELL\SIGAT"
$hora = New-ScheduledTaskTrigger -Daily -At 11:00pm
Register-ScheduledTask -TaskName "SIGAT respaldo diario" -Action $accion -Trigger $hora -Description "Copia de seguridad de SIGAT (RNF-04)"
```

Para probarla en el momento: `Start-ScheduledTask -TaskName "SIGAT respaldo diario"`. El equipo debe estar encendido a esa hora. Guarde también una copia de la carpeta `respaldos` fuera del equipo (disco externo o nube).

## 10. Estructura del repositorio

```
backend/    API REST (Express + Prisma). Ver docs/manual-tecnico.md
frontend/   Aplicación web React (escritorio /admin; campo /campo desde el Sprint 2)
data/       Archivo heredado generado
docs/       Manuales, casos de prueba, registro de desarrollo y capturas
storage/    Archivos generados por el sistema (se versionan: son datos de prueba del caso académico)
```

## 11. Documentación

- `docs/manual-usuario.md`: uso por rol.
- `docs/manual-tecnico.md`: arquitectura, modelo de datos, seguridad y decisiones.
- `docs/casos-de-prueba.md`: casos de prueba con los resultados de la 1.ª ejecución.
- `docs/registro-desarrollo.md`: avance por sprint, métricas y dificultades.
- `SIGAT_SPEC.md`: especificación (fuente de verdad).
