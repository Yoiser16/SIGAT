# Manual de usuario — SIGAT

> Versión del Sprint 3: acceso, usuarios, catálogos, activos, importación, etiquetas QR, escaneo desde el celular, hoja de vida, verificación de inventario, movimientos con actas firmadas y bajas. Mantenimientos, alertas, contratos y tablero se agregarán a medida que se construyan.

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
| Asignar, devolver y trasladar activos; firmar actas | ✔ | ✔ | ✔ | — |
| Consultar movimientos y descargar actas | ✔ | ✔ | ✔ | ✔ |
| Solicitar bajas | ✔ | ✔ | ✔ | — |
| Aprobar o rechazar bajas | ✔ | ✔ | — | — |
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

## 11. Movimientos y actas firmadas (Administrador, Coordinador, Técnico)

Todo movimiento se inicia desde la **hoja de vida** del activo, en el computador o en el celular. Los botones que aparecen dependen del estado del activo:

| Estado del activo | Acciones disponibles |
|---|---|
| Disponible | **Asignar**, **Trasladar**, **Solicitar baja** |
| Asignado | **Registrar devolución**, **Trasladar** (primero pide la devolución), **Solicitar baja** |
| En tránsito | **Recibir traslado** (en la sede destino), **Solicitar baja** |

### 11.1 Asignar un equipo

1. **Asignar** → busque al colaborador por nombre o documento (solo aparecen los de la sede del activo) → escriba observaciones si hace falta → **Continuar a la firma**.
2. En la pantalla de firma, revise con la persona el estado del equipo y los accesorios. El nombre y el documento de quien recibe vienen prellenados.
3. Pida a la persona que **firme en el recuadro** con el dedo o el mouse (**Borrar firma** permite repetirla) y pulse **Confirmar y generar acta**.
4. SIGAT genera el **acta en PDF** con número consecutivo (por ejemplo, ACT-2026-00042), la archiva y el activo queda **Asignado** a esa persona. Pulse **Ver o descargar el PDF** para imprimirla o enviarla.

Mientras el acta no se firme, el movimiento queda **pendiente de firma** y el activo no cambia. La hoja de vida muestra un aviso con el botón **Firmar acta** para completarla después; así, por ejemplo, el colaborador puede firmar en el celular del técnico.

![Firma del acta](capturas/firma-acta-escritorio.png)

### 11.2 Registrar una devolución

**Registrar devolución** → observaciones → **Continuar a la firma**. Quien devuelve firma el acta y el activo queda **Disponible**, sin responsable.

### 11.3 Trasladar a otra sede

1. **Trasladar** → elija la **sede destino** → **Registrar salida**. El activo queda **En tránsito**; esta salida no lleva acta. Si el activo estaba asignado, primero se registra la devolución.
2. En la sede destino, el técnico abre el activo (escaneando la etiqueta o desde **Traslados por recibir** en el inicio de campo o en **Movimientos**) → **Recibir traslado** → observaciones sobre cómo llegó → **Continuar a la firma**.
3. Quien recibe firma el acta. El activo queda **Disponible** en la nueva sede.

Los traslados que llevan más de 3 días en tránsito se resaltan en rojo.

![Firma en el celular](capturas/firma-acta-celular.png)

### 11.4 Historial de movimientos y actas

- **Inventario → Movimientos y actas:** historial de todos los movimientos, con filtros por tipo, sede, fechas y colaborador. Cada fila muestra su acta (con enlace al PDF) o su estado: pendiente de firma, sin firmar (reemplazado) o sin acta (desvinculación por pérdida o hurto).
- **Catálogos → Colaboradores → nombre de la persona:** activos que tiene a cargo e historial de sus movimientos, con sus actas.
- **Hoja de vida del activo:** sección **Movimientos y actas**.

**Corrección de errores:** los movimientos y las actas no se editan ni se borran. Si hubo un error, registre el movimiento contrario (por ejemplo, una devolución) y explíquelo en las observaciones: «Corrección de …».

## 12. Bajas de activos

1. **Solicitar** (Técnico, Coordinador o Administrador): en la hoja de vida, **Solicitar baja** → motivo (obsolescencia, daño irreparable, pérdida u hurto) → justificación → **Enviar solicitud**.
2. **Aprobar o rechazar** (Coordinador o Administrador): **Inventario → Bajas** → **Aprobar baja** o **Rechazar** (el rechazo exige explicar el motivo).
   - Al aprobar, el activo queda **Dado de baja**: sale de los listados (se ve con «Incluir retirados») pero conserva toda su historia.
   - Si el activo está asignado, primero se registra la devolución con acta. **Excepción:** en pérdida o hurto no hay equipo que devolver, así que SIGAT registra automáticamente la desvinculación del responsable.
3. La devolución de un equipo **arrendado** a su proveedor no es una baja: se registra en el contrato de arrendamiento.

![Bajas pendientes](capturas/bajas-pendientes.png)

## 13. Mantenimientos (Administrador, Coordinador, Técnico)

- **Preventivos automáticos:** cada activo tiene su próximo preventivo programado según la frecuencia de su categoría (por ejemplo, impresoras cada 90 días). No hay que crearlos a mano.
- **Registrar la ejecución:** en la hoja de vida, **Registrar mantenimiento** (o, en **Inventario → Mantenimientos**, **Registrar ejecución**) → fecha, diagnóstico, actividades y costo (opcional) → **Registrar ejecución**. Si era un preventivo, SIGAT programa el siguiente.
- **Reportar una falla (correctivo):** en la hoja de vida, **Reportar falla** → describa la falla. Si marca «El equipo sale para reparación», el activo queda **En mantenimiento** hasta que se registre la ejecución; luego vuelve a su estado (asignado o disponible).
- **Pantalla Mantenimientos:** pestañas **Vencidos**, **Próximos**, **Ejecutados** y **Todos**, con filtros por tipo, sede y código. Arriba se ven los vencidos, los que vencen en los próximos 7 días y el porcentaje de **preventivos a tiempo** (ejecutados a más tardar 3 días después de la fecha programada).
- El rol Consulta ve la pantalla, pero no registra.

![Mantenimientos](capturas/mantenimientos.png)

## 14. Alertas y notificaciones

- Todos los días a las **7:00 a. m.** SIGAT envía **un correo resumen** al coordinador y a los técnicos con: preventivos vencidos y por vencer (7 días), garantías por vencer (30 días), contratos de arrendamiento por vencer (30 días) y traslados con más de 3 días en tránsito.
- Los mismos destinatarios reciben una **notificación** en la campana de la barra superior (también en el celular). Al tocarla se abre la pantalla de mantenimientos; **Marcar todas como leídas** limpia el contador.
- **Administrador:** en **Mantenimientos**, el botón **Ejecutar revisión de alertas ahora** hace la revisión en el momento (útil en una demostración). Si el servidor de correo no responde, el correo queda guardado en `storage/correos/` y la pantalla lo indica.

![Notificaciones](capturas/notificaciones.png)

Así llega el correo resumen (bandeja de pruebas Mailpit):

![Correo de alertas](capturas/correo-alertas-mailpit.png)

## 15. Contratos de arrendamiento y proveedores (Coordinador y Administrador; los demás consultan)

1. **Proveedores:** **Inventario → Contratos y proveedores → Proveedores** → **Nuevo proveedor** (NIT con dígito de verificación, razón social, contacto, correo y teléfono).
2. **Contratos:** **Nuevo contrato** → número, proveedor, fechas, canon mensual y condiciones de devolución. La lista muestra cuáles vencen pronto.
3. **Recepción de un equipo arrendado:** abra el contrato → **Registrar recepción de un equipo** → código del activo (debe estar registrado como *arrendado*) → estado físico, accesorios, observaciones y hasta 3 fotos. El equipo queda asociado al contrato.
4. **Devolución al proveedor:** en el contrato, **Devolver al proveedor** en la fila del equipo (solo si está *disponible*; si está asignado, primero registre la devolución del colaborador) → estado y accesorios → **Registrar devolución**. El equipo queda **Devuelto al proveedor**: sale de los listados, pero conserva su historia.

![Contrato](capturas/contrato-detalle.png)

## 16. Tablero de indicadores (todos los roles)

**Tablero de indicadores** en el menú. Filtre por sede y por rango de fechas (por defecto, del 1 de enero a hoy).

- Cinco tarjetas: **índice de discrepancia**, **horas-técnico por verificación**, **preventivos a tiempo**, **movimientos con acta firmada** y **tiempo para ubicar un equipo**. Cada una muestra el valor actual, la línea base del diagnóstico de diciembre de 2025 y la variación: verde si mejoró, rojo si empeoró.
- Gráfico «Línea base frente al valor actual» y la evolución del índice de discrepancia de cada verificación cerrada.
- Totales de activos por estado, sede y categoría; mantenimientos vencidos, contratos por vencer y bajas del periodo (clic para ir a cada pantalla).

![Tablero](capturas/tablero.png)

## 17. Exportar a Excel y CSV

- **Activos, Movimientos y Mantenimientos** tienen los botones **Exportar Excel** y **Exportar CSV**. Se exporta exactamente lo que muestra la pantalla con los filtros aplicados (sin límite de páginas).
- **Verificaciones:** en una sesión cerrada, **Descargar PDF** y **Descargar Excel** entregan el resumen y el detalle de la conciliación con las acciones sugeridas.
- Cada exportación queda registrada en la bitácora.

## 18. Bitácora (Coordinador y Administrador)

**Administración → Bitácora**. Filtre por usuario, entidad, acción y fechas; **Ver detalle** muestra, en una tabla, cada dato con su valor anterior y el nuevo. La bitácora es de solo lectura: nadie puede editarla ni borrarla.

![Bitácora](capturas/bitacora.png)

## 19. Parámetros y líneas base (solo Administrador)

**Administración → Parámetros**:
- **General:** URL pública (a donde apunta el QR de las etiquetas).
- **Mantenimientos:** tolerancia en días para considerar un preventivo «a tiempo».
- **Alertas:** anticipación de mantenimientos, garantías y contratos, días en tránsito y destinatarios del correo diario.
- **Etiquetas QR:** márgenes y separaciones de la hoja carta.
- **Líneas base:** edite los valores del diagnóstico o agregue una línea base por sede con **Agregar línea base**.

Si un valor no es válido, SIGAT lo señala junto al campo y no guarda ningún cambio. Cada cambio queda en la bitácora.

![Parámetros](capturas/parametros.png)

## 20. Búsqueda global

En la barra superior del escritorio, escriba un código, una serie, una marca o el nombre o documento de un responsable: los resultados aparecen mientras escribe. Un clic abre la hoja de vida; Enter abre el listado completo.

![Búsqueda global](capturas/busqueda-global.png)
