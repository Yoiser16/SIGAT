# Manual de usuario — SIGAT

> Versión del Sprint 2: acceso, usuarios, catálogos, activos, importación, etiquetas QR, escaneo desde el celular, hoja de vida y verificación de inventario. Las demás funciones (actas, traslados, mantenimientos, tablero) se agregarán a medida que se construyan.

Para ingresar, abra SIGAT en el navegador (en desarrollo: <http://localhost:5173>).

## 1. Qué puede hacer cada rol

| Acción | Administrador | Coordinador de TI | Técnico de soporte | Consulta |
|---|:-:|:-:|:-:|:-:|
| Consultar activos, sedes, colaboradores y categorías | ✔ | ✔ | ✔ | ✔ |
| Registrar y editar activos; importar el inventario | ✔ | ✔ | ✔ | — |
| Registrar y editar colaboradores | ✔ | ✔ | ✔ | — |
| Imprimir etiquetas QR | ✔ | ✔ | ✔ | — |
| Escanear etiquetas y ver la hoja de vida | ✔ | ✔ | ✔ | ✔ |
| Ejecutar verificaciones de inventario | ✔ | ✔ | ✔ | — |
| Consultar los resultados de las verificaciones | ✔ | ✔ | ✔ | ✔ |
| Crear y editar sedes, áreas y categorías | ✔ | — | — | — |
| Gestionar usuarios y roles | ✔ | — | — | — |

Los botones de las acciones que su rol no puede usar no aparecen en pantalla.

## 2. Iniciar y cerrar sesión (todos los roles)

1. Escriba su correo y su contraseña y pulse **Ingresar**.
2. Si los datos no son correctos, verá «Correo o contraseña incorrectos.». Después de **5 intentos fallidos**, la cuenta se bloquea por 15 minutos.
3. **Primer ingreso:** si el administrador le entregó una contraseña temporal, el sistema le pedirá cambiarla. La nueva contraseña debe tener al menos 8 caracteres, con letras y números.
4. Para salir, pulse **Cerrar sesión** (arriba a la derecha).

![Inicio de sesión con error](capturas/login-error.png)

## 3. Activos

### 3.1 Consultar y buscar

Menú **Inventario → Activos**.

- **Buscar:** escriba un código (ALT-TAB-0042), una serie (con o sin guiones o espacios), una marca, un modelo, o el nombre o documento del responsable. Los resultados se actualizan mientras escribe.
- **Filtrar** por sede, área, categoría, estado, propiedad (propio o arrendado) y «Requiere revisión».
- Los activos dados de baja o devueltos al proveedor no aparecen, salvo que marque **Incluir retirados**.
- Pulse el código de un activo para ver su detalle.

![Listado de activos](capturas/listado-activos.png)

### 3.2 Registrar un activo (Administrador, Coordinador, Técnico)

1. **Activos → Registrar activo**.
2. Elija la **categoría**, que determina el código (por ejemplo, Tableta → ALT-TAB-…). Luego escriba la marca, el modelo y la serie.
3. Elija la **sede**, el área y, si ya tiene uno, el **responsable** (búsquelo por nombre o documento). Con responsable, el activo queda «Asignado»; sin él, «Disponible».
4. Complete los datos de compra y garantía y los técnicos que aparecen según la categoría.
5. Pulse **Registrar activo**. El sistema muestra el **código generado**, que no cambia nunca.

Si la serie ya existe, el sistema lo indica y le dice qué activo la tiene.

![Registro de activo](capturas/registrar-activo.png)

### 3.3 Editar un activo

En el detalle del activo pulse **Editar**. Puede cambiar marca, modelo, serie, datos técnicos, compra, garantía, propiedad, área, observaciones y la marca de revisión. **El código, la categoría, la sede y el responsable no se editan aquí**: cambiarán mediante asignaciones, devoluciones y traslados, que dejan constancia firmada.

## 4. Importar el inventario heredado (Administrador, Coordinador, Técnico)

Menú **Inventario → Importar inventario**. El asistente tiene 3 pasos:

1. **Cargar archivo:** seleccione el archivo de Excel (`.xlsx`) y pulse **Analizar archivo**. En este paso no se guarda nada.
2. **Revisar el análisis:**
   - Cifras: filas leídas, las que se importarán, las duplicadas (se descartan), las que ya existen en SIGAT, las que tienen serie incompleta (se importan marcadas «Requiere revisión») y las que tienen errores.
   - Pestaña **Responsables por confirmar:** los nombres que coinciden exactamente se vinculan solos. En los demás, revise la persona sugerida:
     - **Aproximada:** el sistema propone a la persona más parecida; verifique que sea correcta.
     - **Dudosa: elija manualmente:** hay varias personas parecidas o la similitud es baja; elija usted la correcta de la lista.
     - **No encontrado:** probablemente ya no trabaja en la empresa.

     Si ninguna opción es correcta, deje **Sin responsable**: el activo quedará disponible y el nombre original se guardará en las observaciones.
   - Pestañas **Duplicadas** y **Serie incompleta:** muestran cada fila con su motivo.
3. Pulse **Confirmar e importar**. El sistema crea los activos con código nuevo y muestra el **reporte de migración**: cantidades y rango de códigos por categoría, y activos por sede. La operación queda registrada en la bitácora.

![Análisis de la importación](capturas/importacion-1-analisis.png)
![Reporte de migración](capturas/importacion-2-reporte.png)

Después de importar, use **Ver activos para revisión** para completar las series faltantes verificando cada equipo físicamente.

## 5. Colaboradores (Administrador, Coordinador, Técnico)

Menú **Catálogos → Colaboradores**. Busque por nombre o documento y filtre por sede o estado laboral. Con **Nuevo colaborador** registre documento (solo números, único), nombres, apellidos, cargo, sede, área, correo y teléfono. Para indicar que alguien ya no trabaja en la empresa, edítelo y desmarque **Activo laboralmente**. El sistema no lo permite si la persona todavía tiene equipos a cargo.

![Colaboradores](capturas/colaboradores.png)

## 6. Sedes, áreas y categorías

- **Sedes y áreas** (menú Catálogos): todos consultan; solo el administrador crea, edita o desactiva sedes (no se puede desactivar una sede con activos) y agrega o renombra áreas.
- **Categorías:** el prefijo de 3 letras forma parte del código de los activos y no se puede cambiar si la categoría ya tiene activos. La frecuencia (en días) se usará para programar los mantenimientos preventivos.

## 7. Usuarios (solo Administrador)

Menú **Administración → Usuarios**.

1. **Nuevo usuario:** busque el colaborador, escriba el correo de acceso y elija el rol. Al guardar aparece una **contraseña temporal**, que se muestra una sola vez: entréguela personalmente. El usuario deberá cambiarla en su primer ingreso.
2. **Editar:** cambie el correo o el rol.
3. **Restablecer contraseña:** genera una nueva contraseña temporal (por ejemplo, si el usuario la olvidó).
4. **Desactivar:** el usuario pierde el acceso de inmediato. No se puede desactivar ni quitar el rol al último administrador activo.

![Usuarios y contraseña temporal](capturas/usuarios-contrasena-temporal.png)

## 8. Etiquetas QR (Administrador, Coordinador, Técnico)

Cada etiqueta mide 50 × 25 mm: a la izquierda el código QR y a la derecha el nombre de la empresa, el código del activo y las instrucciones. Se imprimen en hojas carta de 30 etiquetas (3 columnas × 10 filas).

- **Una etiqueta:** en la hoja de vida del activo, pulse **Imprimir etiqueta**.
- **Un lote:** en **Activos**, marque las casillas de los equipos y pulse **Imprimir seleccionados**, o filtre (por sede o categoría, por ejemplo) y pulse **Imprimir todo el resultado** (máximo 1.000 por archivo).
- **Hoja usada en parte:** en **Empezar en la casilla** elija la primera casilla libre (1 a 30); la primera etiqueta se imprimirá ahí.

Se descarga un PDF. Imprímalo al **100 % (tamaño real)**, sin «ajustar a la página». El código del activo nunca cambia, así que una etiqueta solo se reimprime si se daña.

## 9. Usar SIGAT en el celular (modo campo)

Al iniciar sesión desde el celular, SIGAT abre el **inicio de campo**, con botones grandes para usar con una mano. Puede instalarlo como aplicación: pulse **Instalar SIGAT en este celular** (Android) o, en Safari, *Compartir → Agregar a inicio* (iPhone).

### 9.1 Escanear una etiqueta

1. En el inicio de campo pulse **Escanear**. La cámara trasera se abre sola; la primera vez, permita el acceso a la cámara.
2. Apunte al código QR. Al leerlo, el celular vibra y se abre la hoja de vida del equipo.
3. Si hay poca luz, pulse **Linterna** (en los celulares que la tienen).
4. **Etiqueta dañada o cámara que no funciona:** escriba el código en «¿La etiqueta está dañada? Digite el código» y pulse **Ver**. Puede escribirlo completo (ALT-TAB-0042) o abreviado (TAB-42).

También puede escanear la etiqueta con la cámara normal del celular: se abre SIGAT y, si no ha iniciado sesión, se la pide antes de mostrar cualquier dato.

![Inicio de campo](capturas/campo-inicio-celular.png)

### 9.2 Hoja de vida

Muestra el estado, la sede y el área, el responsable (con su teléfono para llamarlo), la compra y la garantía (vigente, por vencer o vencida), el contrato si es arrendado, los datos técnicos, las verificaciones en que se ha leído y la línea de tiempo con todos los cambios. En el escritorio se abre desde el código del activo en el listado.

![Hoja de vida en el celular](capturas/hoja-de-vida-celular.png)

## 10. Verificación de inventario (Administrador, Coordinador, Técnico)

Una verificación compara lo que dice SIGAT con lo que realmente hay en una sede.

1. **Abrir la sesión** (escritorio): **Inventario → Verificaciones → Nueva verificación**, elija la sede y marque a los compañeros que participarán. En ese momento SIGAT congela la lista de **activos esperados** de la sede (los que no están retirados ni en tránsito). Solo puede haber una sesión abierta por sede.
   - Solo los **participantes** pueden leer equipos y cerrar la sesión. Si usted no fue incluido, abra la sesión en **Verificaciones** y pulse **Unirme a esta verificación**. Quien ya participa puede pulsar **Agregar participantes** para sumar a sus compañeros.
   - Mientras la sesión está abierta se muestra el **avance de lectura** y cuántos equipos quedan **por encontrar**. El índice de discrepancia se calcula al cerrar.
2. **Leer los equipos** (celular): en el inicio de campo aparece **Verificación en curso**. Escanee cada etiqueta; la cámara sigue activa para leer una tras otra. Cada lectura muestra una tarjeta de color, vibra y suena distinto según el resultado:
   - **Verde · Encontrado:** el equipo está registrado en esta sede.
   - **Ámbar · Encontrado con diferencia:** si el área o el responsable no coinciden, pulse **Área o responsable diferente** y escriba qué encontró.
   - **Violeta · Registrado en otra sede:** el equipo figura en otra sede.
   - **Rojo · No registrado:** el código no existe en SIGAT. Si el equipo no tiene etiqueta, pulse **Equipo sin etiqueta** y descríbalo.
   - **Gris · Ya se había leído:** la lectura repetida se ignora.

   Los contadores muestran en vivo cuántos equipos se esperan, cuántos se han encontrado y cuántos faltan.
3. **Cerrar la sesión:** pulse **Cerrar sesión de verificación** y confirme. SIGAT calcula:
   - **Faltantes:** esperados que no se leyeron.
   - **Índice de discrepancia** = (faltantes + encontrados con diferencia) ÷ esperados × 100.
   - **Sobrantes** (de otra sede y no registrados), que se informan aparte.
   - **Horas-técnico** = duración de la sesión × número de participantes.
4. **Conciliación** (escritorio): en el detalle de la sesión, cada pestaña (faltantes, con diferencia, de otra sede, no registrados, encontrados) lista los equipos con su **acción sugerida**: buscar el equipo o solicitar la baja, actualizar el área o la asignación, registrar el traslado o registrar el activo.

![Verificación en curso](capturas/verificacion-en-curso-celular.png)
![Conciliación](capturas/verificacion-conciliacion.png)
