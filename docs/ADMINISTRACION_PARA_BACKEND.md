# Administración: contrato, ajustes backend y pruebas de aceptación

Responsable frontend: Paulo. Revisión: 3 de noviembre de 2026.
Frontend: `feature/administracion-backend`, creada desde develop.
Backend inspeccionado y probado: origin/main
`6c2b87b8f0a9c22af25778744a1677bc53c0e810`.
Este documento es autosuficiente: no necesita un JSON ni otro archivo adjunto.

## Prompt para el LLM del equipo backend

Revisa el código existente y corrige los fallos comprobados del apartado 5.
Reutiliza DataImportService, DataImportController, AccessController, UserService y
el formato ApiError. Las APIs ya existen y el frontend ya las consume; no las
reescribas ni cambies rutas, nombres de campos o semántica sin coordinarlo.
Actualiza Swagger y agrega pruebas de integración con usuarios sintéticos y una
base separada. Respeta la arquitectura y el flujo de entrega del equipo backend.
No modifiques cuentas reales para ejecutar casos negativos.

## 1. Funciones frontend implementadas

Con sesión real, Administración consulta el backend. La demostración anterior
queda solo para las sesiones de demostración permitidas en desarrollo.

- Descarga de plantilla XLSX compatible con backend, sin filas de ejemplo que
  puedan importarse accidentalmente.
- Envío multipart para previsualizar; resultados por fila y conteos del servidor.
- Confirmación explícita de solo VALID, bloqueo del doble clic y consulta del
  lote si se pierde o es inválida la respuesta. No hay reintento automático del POST.
- Historial de lotes persistidos, incluidos PREVIEW y COMPLETED, con reintento de
  consulta y sin sustituir errores por lotes ficticios.
- Registro de administrativos institucionales; consulta, búsqueda, activación y
  desactivación con confirmación. Se actualiza la pantalla tras respuesta válida.
- El frontend no permite desactivar la propia cuenta desde esta pantalla.
- Los 401/403 invalidan la sesión mediante el cliente HTTP compartido.

Las respuestas controladas de Playwright verifican la interfaz. La prueba de que
desactivar afecta la autorización se ejecutó adicionalmente contra los servicios,
filtros y PostgreSQL del backend, con una identidad sintética.

## 2. Plantilla y tratamiento de filas

Archivo .xlsx; primera hoja de datos. La plantilla del frontend usa el nombre
Expedientes. El backend lee la primera hoja, independientemente de ese nombre.
El cliente admite hasta 20 MiB, compatible con el máximo predeterminado del
servidor; mantener ese límite coordinado si cambia MAX_FILE_SIZE.

| Encabezado | Requerido | Formato |
| --- | --- | --- |
| numero_expediente | Sí | Texto no vacío, máximo 100 caracteres. |
| fecha_inicio | Sí | AAAA-MM-DD; no posterior a hoy en America/Lima. |
| nombres | Sí | Texto no vacío, máximo 150 caracteres. |
| apellidos | Sí | Texto no vacío, máximo 150 caracteres. |
| titulo_trabajo | Sí | Texto no vacío. |
| documento | No | Texto, máximo 30 caracteres; conservar ceros iniciales. |
| escuela | No | Nombre del catálogo; si se proporciona y no existe, OBSERVED. |
| programa_academico | No | Texto, máximo 200 caracteres. |
| modalidad | No | Nombre del catálogo; si se proporciona y no existe, OBSERVED. |
| estado | No | Nombre del catálogo; si se proporciona y no existe, OBSERVED. |

El backend admite otros alias y formatos de fecha, pero el frontend genera los
encabezados anteriores y recomienda ISO. No confundir con la plantilla demo
antigua: Graduando en una sola celda y Grado no corresponden a este contrato.

| Estado | Comportamiento actual |
| --- | --- |
| VALID | Se incluye en stagedRecords y se importa al confirmar. |
| OBSERVED | Se omite. Incluye duplicados o referencias no encontradas. |
| REJECTED | Se omite. Faltan campos obligatorios o hay valores inválidos. |

La interfaz ya informa esta regla. No presenta OBSERVED como "importado con
observaciones". Si PO quiere importar observadas, primero debe acordarse qué se
puede corregir/aceptar; modificar juntos el staging, conteos, confirmación y UI.
No convertir observadas a válidas solo para que el conteo parezca coincidir.

Los catálogos opcionales pueden quedar nulos según el backend actual. El frente
de Expedientes debe representar esos registros incompletos sin inventar IDs ni
descartarlos silenciosamente. Esa decisión no se resuelve cambiando el conteo
de lotes ni simulando registros en Administración.

## 3. Contrato HTTP de carga histórica existente

Base: `/api/v1`. En todas las rutas de negocio:
`Authorization: Bearer <Google ID token JWT>`.

### POST /data-imports/preview

multipart/form-data, parte **file** con el XLSX. Dejar que el navegador genere el
boundary; no enviar un File serializado como JSON. Respuesta 200:

```json
{
  "importId": 21,
  "fileName": "historico.xlsx",
  "status": "PREVIEW",
  "totalRecords": 3,
  "validRecords": 1,
  "rejectedRecords": 1,
  "observedRecords": 1,
  "requiredColumns": ["numero_expediente", "fecha_inicio", "nombres", "apellidos", "titulo_trabajo"],
  "rows": [
    {"rowNumber": 2, "status": "VALID", "messages": []},
    {"rowNumber": 3, "status": "OBSERVED", "messages": ["Escuela no encontrada en el catálogo"]},
    {"rowNumber": 4, "status": "REJECTED", "messages": ["Nombres obligatorios"]}
  ]
}
```

No crea graduandos, expedientes ni trabajos. Sí guarda un lote PREVIEW con el
staging de las válidas. totalRecords = validRecords + rejectedRecords + observedRecords.
rowNumber corresponde a la fila original del Excel. messages siempre es un array.
Archivo vacío, extensión incorrecta o columna obligatoria ausente → 400 esperado.

### POST /data-imports/{id}/confirm

ID numérico de la previsualización. Sin body. Solo el creador puede confirmar.
Respuesta 200 `DataImportResponse`:

```json
{
  "id": 21,
  "fileName": "historico.xlsx",
  "importedById": 7,
  "totalRecords": 3,
  "importedRecords": 1,
  "rejectedRecords": 1,
  "observedRecords": 1,
  "status": "COMPLETED",
  "importedAt": "2026-11-03T10:00:00"
}
```

La operación completa debe ser transaccional. Solo crea las filas válidas del
staging; después marca COMPLETED y vacía stagedRecords. Una confirmación repetida
debe devolver 409 y conservar un único resultado. Si aparecen duplicados o cambian
catálogos entre preview y confirm, 409 y ningún importado parcial.

### GET /data-imports y GET /data-imports/{id}

Listado: 200 array completo de DataImportResponse. Detalle: 200 del mismo DTO o
404 si no existe. Sin resultados: []. status es PREVIEW o COMPLETED.
importedRecords es 0 mientras está pendiente. importedAt actualmente se registra
al crear el lote; por eso la UI lo etiqueta como fecha de registro, no de confirmación.
Conservar arrays, IDs y nombres. Si se agrega paginación o fecha de confirmación,
acordar el nuevo contrato antes de sustituir la respuesta existente.

Cerrar la revisión en frontend no confirma ni borra el lote del servidor.
Tras recargar, las revisiones pendientes siguen apareciendo como PREVIEW.

## 4. Contrato de accesos existente

### GET /accesses

200 array de `UserResponse`; [] si no hay resultados:

```json
[
  {"id": 8, "email": "administrativo@unsa.edu.pe", "fullName": "Administrativo QA", "googleSubject": null, "role": "ADMIN_GT", "active": true}
]
```

### POST /accesses

```json
{
  "email": "administrativo@unsa.edu.pe",
  "fullName": "Administrativo QA",
  "googleSubject": null,
  "role": "ADMIN_GT",
  "active": true
}
```

201 con UserResponse + Location. Email máximo 150, nombre máximo 200; frontend
normaliza el correo a minúsculas y exige @unsa.edu.pe. No se crean contraseñas
ni se envía invitación. googleSubject null permite aprovisionar por correo antes
del primer ingreso Google. Duplicado → 409. Rol operativo único: ADMIN_GT.

### PATCH /accesses/{id}/active

Body `{"active": false}` para desactivar o `{"active": true}` para activar.
200 con UserResponse actualizado. El booleano representa el estado deseado;
repetir la misma solicitud no debe invertirlo de nuevo.

Persistir en users.is_active. La siguiente petición protegida de esa identidad,
incluido un JWT todavía vigente, debe devolver 403 si fue desactivada.
Reactivar permite volver a autorizarla. No basta cambiar un botón en frontend.

## 5. Correcciones backend comprobadas que se solicitan

### B-ADM-01: conservar los estados HTTP de ResponseStatusException

Reproducción comprobada con origin/main 6c2b87b:

1. Subir XLSX sin la columna nombres a /data-imports/preview.
2. DataImportService lanza ResponseStatusException con 400.
3. Respuesta observada: **500**; contrato requerido: **400**.

Segunda reproducción:

1. Previsualizar una fila válida y confirmar el importId → 200 COMPLETED.
2. Confirmar el mismo importId de nuevo.
3. No se duplica el expediente, pero la respuesta observada es **500**;
   contrato requerido: **409**.

GlobalExceptionHandler tiene un manejador genérico de Exception que intercepta
ResponseStatusException. Agregar un manejador específico que preserve su estado
y motivo y devuelva ApiError coherente; mantener 500 solo para fallos internos.
Cubrir también el 403 que el servicio utiliza cuando el lote pertenece a otro
usuario. No cambiar el comportamiento del cliente para interpretar 500 como
una validación normal ni devolver 200 para representar un rechazo.

Formato de error que ya consume frontend:

```json
{
  "timestamp": "2026-11-03T15:00:00Z",
  "status": 409,
  "error": "Conflict",
  "message": "La importación ya fue confirmada",
  "validationErrors": {}
}
```

### B-ADM-02: incorporar cobertura de confirmación y autorización

Incorporar al repositorio backend los escenarios del apartado siguiente. La prueba
adicional de dos confirmaciones simultáneas con el mismo ID devolvió 200/409 y
creó un solo expediente. Conservar esa garantía en pruebas permanentes; el
cliente no controla otras pestañas ni otros consumidores de la API.
Conservar la operación atómica y el estado persistido aun cuando se pierda la respuesta.

La protección de la propia cuenta en la UI no es una restricción del UserService
actual. Si PO requiere impedir autodesactivación o desactivar al último
administrativo, acordar y hacer cumplir esa política también en servidor.

## 6. Pruebas y condiciones para aprobar

Frontend: npm run check aprobado y **111/111 pruebas Playwright** aprobadas,
incluidas 14 nuevas de Administración. Prueban multipart, plantilla, estados de
filas, confirmación explícita, doble clic, respuesta perdida, historial tras
recarga, altas, PATCH, errores, autorización y diseño móvil/escritorio.

Verificación adicional sobre una copia temporal del backend y PostgreSQL aislado:

| Escenario | Resultado observado |
| --- | --- |
| Preview no crea expedientes; confirmación importa solo VALID; consulta posterior conserva COMPLETED. | Aprobado. |
| Desactivar acceso sintético cambia users.is_active; auth/me y dashboard pasan a 403; reactivar restaura 200. | Aprobado. |
| Dos confirmaciones simultáneas del mismo lote. | Aprobado: un expediente y respuestas 200/409. |
| Plantilla sin nombres debe devolver 400. | Falla: devuelve 500. |
| Confirmación secuencial repetida debe devolver 409 y no duplicar expedientes. | No duplica registros; falla el estado HTTP, devuelve 500. |

En total se comprobaron cinco escenarios backend: tres aprobaron y dos fallaron
por los estados HTTP descritos. No equivalen a cinco pruebas frontend simuladas.
El código backend del workspace no se modificó y los casos no se ejecutaron
contra cuentas o expedientes reales. No se declara cerrado QA mientras sigan
los errores de contrato descritos.

Pruebas que backend debe entregar:

1. Preview con una VALID, una OBSERVED y una REJECTED: conteos 1/1/1, ningún expediente creado.
2. Confirmar: exactamente un expediente, su graduando y trabajo, lote COMPLETED recuperable en otra petición.
3. Confirmar de nuevo y confirmar desde dos solicitudes simultáneas: un solo resultado persistido, conflicto 409 para la repetida.
4. Archivo inválido/columna ausente → 400; lote inexistente → 404; lote ajeno → 403.
5. Catálogo o duplicado sobrevenido → 409, sin importación parcial.
6. Alta institucional → 201, duplicado → 409; activar/desactivar persiste.
7. Identidad ya autenticada tras desactivación → 403 en rutas protegidas; reactivación → 200.
8. Sin JWT → 401; usuario inactivo/no autorizado → 403. No usar una cuenta real para la prueba negativa.

Al devolver la corrección, informar commit, perfil probado, cambios de Swagger y
resultados de pruebas. Conservar los contratos existentes para que frontend pueda
repetir la validación sin modificar payloads.
