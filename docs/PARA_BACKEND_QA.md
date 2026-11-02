> Pedido histórico entregado el 31/10. El 02/11 se comprobó que backend main
> `11f1b03` incorpora los ajustes compatibles. Los hallazgos previos de este
> documento describen el estado anterior a esa implementación. Adjuntos y ETag
> siguen como propuestas pendientes. No reenviar como pedido de rehacer lo ya implementado.

Revisa primero el código y las pruebas existentes. Implementa los ajustes de
autorización, dashboard y metadatos descritos aquí reutilizando las rutas y DTO
actuales. Adapta la implementación a la arquitectura y al flujo de entrega del
repositorio backend, con migraciones y pruebas cuando correspondan.
No reconstruyas asesor/jurado/resoluciones/sorteos: ya existen. No cambies nombres
de campos ni envuelvas los arrays en objetos sin coordinarlo con frontend.

Este archivo contiene el contrato y las instrucciones necesarios; no requiere
adjuntar otro JSON. Actualiza Swagger/OpenAPI del backend a partir de los métodos,
parámetros, esquemas y errores descritos aquí. Las reglas marcadas **PO** son propuestas
de aceptación: registrar la decisión antes de cambiar el criterio de negocio.
Las APIs de archivo y concurrencia del apartado final son **propuestas nuevas**,
todavía no consumidas por el frontend. Separarlas de las correcciones compatibles.

## 1. Autenticación existente: verificar y completar la autorización

Base común: `/api/v1`. Cabecera de rutas protegidas:
`Authorization: Bearer <Google ID token JWT>`. No se necesita una API de contraseña.

`GET /auth/me`, sin body ni parámetros, devuelve 200:

```json
{
  "id": 7,
  "email": "paulo@unsa.edu.pe",
  "fullName": "Paulo QA",
  "googleSubject": "google-subject",
  "role": "ADMIN_GT",
  "active": true
}
```

`googleSubject` admite null. Los otros campos son obligatorios para abrir sesión.
Todas las rutas de negocio deben rechazar token ausente/inválido/vencido con
401; identidad válida no registrada, inactiva, sin rol autorizado o ajena a la
institución con 403. Validar JWT (firma, issuer, audience, expiración) y las
condiciones institucionales del proveedor; no confiar en los datos del navegador.

En el código revisado, `RegisteredUserFilter` comprueba registro/activo pero no
rol/dominio; completar o demostrar esas garantías en la política efectiva.
Los perfiles dev/test permiten operaciones anónimas fuera de Expedientes:
no usarlos como evidencia de autorización del despliegue QA. Se observó
`/auth/me` anónimo → 404 y `/dashboard` anónimo → 200 en dev.

Pruebas backend: autorizado → 200; ausente/inválido/vencido → 401;
no registrado/inactivo/rol distinto/correo no institucional → 403. Repetir
lecturas y escrituras representativas, incluidos CRUD de resoluciones y `/academic`.
Usar fixtures y JWT de prueba; no desactivar la cuenta real de Paulo.

## 2. Inicio: conservar el contrato y acordar los indicadores

`GET /catalogs/schools` → 200, array de `{id: number, name: string, active: boolean}`.
`GET /dashboard?year=2026&schoolId=5` → 200, sin body:

```json
{
  "total": 0,
  "active": 0,
  "observed": 0,
  "defended": 0,
  "statusDistribution": {},
  "upcomingDefenses": [],
  "recentExpedients": [],
  "asOfDate": "2026-10-31",
  "timeZone": "America/Lima"
}
```

Los siete primeros campos ya existen. `asOfDate`/`timeZone` son adiciones
solicitadas, compatibles: el frontend tolera su ausencia durante la transición.
Las listas contienen `ExpedientApiModels.Summary`, no un DTO nuevo. El esquema
se detalla a continuación. No renombrarlas a distribution/upcoming/recent.

Contrato de `Summary` para ambas listas y para las consultas de expedientes:

| Campo | Tipo JSON |
| --- | --- |
| id | Entero positivo. |
| number | String. |
| startDate | String fecha YYYY-MM-DD. |
| graduateId | Entero positivo. |
| graduateName | String. |
| documentNumber | String o null. |
| schoolId | Entero positivo o null. |
| schoolName, academicProgram | String o null. |
| modalityId, statusId | Entero positivo o null. |
| modalityName, statusName, researchTitle | String o null. |
| defenseDate | String fecha YYYY-MM-DD o null. |
| defenseResult | String o null. |
| updatedAt | String fecha/hora ISO 8601 o null; conservar el formato existente y documentar su zona. |
| degree, observations, studentCode | String o null. |
| researchWorkId | Entero positivo o null. |
| researchWorkType, graduateFirstNames, graduateLastNames | String o null. |
| createdByName, updatedByName | String o null. |

El frontend requiere id, number, startDate y graduateName. Conservar los demás
campos del DTO existente; no sustituir null por valores ficticios. Counts
total/active/observed/defended y valores de statusDistribution: enteros no negativos.
Las listas siempre son arrays, incluidos los resultados vacíos. asOfDate es fecha
YYYY-MM-DD y timeZone es el string America/Lima.

Filtros opcionales: year entero entre 1900 y 9999 = año de inicio del expediente;
schoolId entero positivo = escuela del graduando. Omitir para todos. Aplicar
ambos filtros a todos los conteos y listas; valores inválidos → 400.

| Campo | Criterio de aceptación propuesto |
| --- | --- |
| total | Todo el conjunto filtrado, nunca el tamaño de una página. |
| active | **PO:** Registrado + En trámite + Observado. Hoy el backend cuenta todo salvo Completado, incluidos Sustentado. Ratificar la definición. |
| observed | Estados cuyo nombre contiene observ, sin distinguir mayúsculas; acordar catálogo estable si se cambia esta regla. |
| defended | Fecha hasta el corte inclusive y resultado no nulo/vacío ni Pendiente. |
| statusDistribution | Mapa nombre de estado → cantidad; suma = total; conservar estados adicionales. |
| upcomingDefenses | **PO:** hasta 5 pendientes desde el corte inclusive; fecha ASC, ID ASC. |
| recentExpedients | **PO:** hasta 8; updatedAt DESC, nulos al final, ID DESC como desempate. |

Usar un Clock de negocio en America/Lima para el corte y devolver el mismo corte
que se utilizó en todos los cálculos. El comparator actual de recientes invierte
también nullsLast al aplicar reversed(); cubrir nulos y empates en las pruebas.

Evidencia del 30/10, repetida el 31/10, dataset local 2026: total 10, observados 2, sustentados 4;
activos SQL según propuesta 6 frente a API 8. También difieren los recientes
cuando empatan updatedAt. Son diferencias de reglas/orden pendientes de acuerdo,
no ausencia del módulo. El frontend muestra lo que responde la API.

Pruebas backend: filtros individual/combinado, vacío, estados adicionales, límites
de fecha, resultado nulo/vacío/Pendiente, futuros, empates/nulos de actualización.
El script frontend `npm run qa:dashboard:db -- --year=2026` compara SQL/API con el
criterio propuesto; con `--ui` y una sesión vigente compara también API/tarjetas.
Si PO elige otro criterio, actualizar conjuntamente servicio, SQL y contrato.

## 3. S9: contrato que el frontend ya consume

| Método y ruta | Resultado actual |
| --- | --- |
| GET /expedients/search | Array de Summary; los filtros existentes se conservan. |
| GET /expedients/{id}/detail | 200 Detail con summary, resolutions, advisor, jury, draws, defense y datos generales. id numérico. |
| GET /catalogs/teachers | 200 array `{id, fullName, email, documentNumber}`. |
| PUT /expedients/{id}/academic | 200 Detail; reemplazo completo y transaccional. |
| GET /resolutions | 200 array ResolutionResponse completo; búsqueda por número en cliente. |
| GET /resolutions/{id} | 200 ResolutionResponse o 404. |
| POST /resolutions | 201 ResolutionResponse + Location. |
| PUT /resolutions/{id} | 200 ResolutionResponse o 404. |
| DELETE /resolutions/{id} | 204 sin body; 404 inexistente; 409 si está en uso. |

Body actual de POST/PUT de resoluciones:

```json
{
  "expedientId": 1,
  "number": "RES-2026-001",
  "resolutionDate": "2026-10-01",
  "resolutionType": "Asesor",
  "fileUrl": "https://documentos.example/res-2026-001.pdf"
}
```

Respuesta = el mismo objeto más `id` numérico positivo. `expedientId` y `number`
obligatorios; número no vacío, máximo 100 caracteres, duplicado por expediente
sin distinguir mayúsculas → 409. Los últimos tres campos admiten null;
resolutionType máximo 50, texto libre. Mantener valores históricos.
El formulario conserva expedientId al editar. No mover resoluciones entre
expedientes si quedan referencias incompatibles. DELETE debe proteger vínculos
en servidor aunque frontend haya hecho una consulta previa.

Body actual del reemplazo académico (ejemplo, no datos para ejecutar):

```json
{
  "resolutions": [
    { "id": 10, "clientId": "resolution-10", "number": "RES-2026-001", "date": "2026-10-01", "type": "Asesor" }
  ],
  "advisor": { "id": 5, "teacherId": 1, "resolutionClientId": "resolution-10", "assignedAt": "2026-10-02" },
  "jury": [
    { "id": 6, "teacherId": 2, "role": "PRESIDENTE", "resolutionClientId": null }
  ],
  "draws": [
    { "id": 8, "date": "2026-10-02", "resolutionClientId": null, "teacherIds": [2, 3] }
  ],
  "defense": { "date": "2026-10-20", "result": "Aprobado" }
}
```

Semántica importante: resolutions/draws obligatorios; [] elimina sus registros.
advisor/defense null elimina; jury null elimina, [] es inválido en el servicio
actual. Nuevas asignaciones usan id null. resolutionClientId debe apuntar al
clientId de una resolución incluida. Roles: PRESIDENTE, SECRETARIO, VOCAL,
ACCESITARIO; no repetir docente ni cargo. En /academic los nombres son date/type,
distintos de resolutionDate/resolutionType del CRUD. Conservar fileUrl en
resoluciones con ID existente; /academic no recibe archivos ni ese campo.

El frontend consulta el detalle reciente antes del PUT, conserva otras secciones,
bloquea guardados paralelos dentro de la pestaña y rechaza un borrador si su
sección cambió. Para intercambios de cargo/docente recrea las asignaciones
modificadas; no exige cambiar la UNIQUE para poder usar la UI actual.
No elimina silenciosamente sorteos/sustentaciones heredados sin fecha.

### Ajuste backend compatible: última actualización

F-GT-21.6 exige fecha y usuario responsable, no necesariamente una tabla nueva de
historial de todos los cambios. `/academic` ya actualiza esos metadatos del padre.
`ResolutionService.create/update/delete` no actualiza el expediente asociado:
hacerlo en la misma transacción, derivando al usuario del JWT. Devolver luego
updatedAt/updatedByName coherentes en detalle, consultas y recientes. No recibir
un responsable arbitrario del cliente ni escribirlo solo en la UI.

## 4. Ampliaciones a coordinar, todavía sin consumo frontend

### Documento digital de resolución: propuesta para F-GT-09.2

Hoy fileUrl es una referencia de texto, sin subida/descarga de archivo. PO debe
aceptar explícitamente si almacenar esa referencia satisface el requerimiento;
si se requiere adjunto administrado, implementar este contrato propuesto:

| Método y ruta nueva | Entrada / salida propuesta |
| --- | --- |
| PUT /resolutions/{id}/document | multipart/form-data, parte file; 200 ResolutionResponse actualizado. Reemplazo atómico del documento. |
| GET /resolutions/{id}/document | 200 binario con Content-Type real y Content-Disposition; 404 si no existe documento. |

Ambas autenticadas/autorizadas; 400 vacío/tipo rechazado, 413 excede tamaño,
415 tipo no admitido. Publicar tipos/tamaño configurables (propuesta inicial:
PDF, 10 MiB; **confirmar política**). No exponer rutas internas del disco ni una
URL pública que eluda autorización. Una descarga protegida con Bearer requiere
consumo autenticado en frontend; no basta un enlace HTML a ese endpoint.
Entregar OpenAPI, pruebas de acceso/tamaño/tipo/reemplazo y un ejemplo curl.
Frontend implementará selector/subida/descarga cuando se confirme el contrato.

### Concurrencia del reemplazo: propuesta de versión/ETag

El GET previo del frontend no resuelve una carrera entre dos usuarios. Propuesta:
GET /expedients/{id}/detail devuelve ETag fuerte, por ejemplo `"academic-7"`;
PUT /expedients/{id}/academic recibe If-Match; versión antigua → 412 sin cambios;
éxito → 200 Detail y nuevo ETag. Verificación y escritura deben ser atómicas.
Toda mutación que afecte al agregado (incluido CRUD de resoluciones y APIs por
proceso) invalida la versión. Exponer ETag y permitir If-Match por CORS.
Coordinar el cliente antes de exigir la cabecera (objetivo final sin ella → 428).
El frontend actual todavía no envía If-Match. Entregar la migración por etapas
sin romper las operaciones existentes y probar dos escrituras simultáneas.

## 5. Límites y entrega verificable

- RF-GT-P01 (18 meses), P02 (15 días) y P03 (aprobación de plan) están en la
  sección de hallazgos pendientes de formalización del documento v3.1. No
  agregarlos como bloqueantes de la línea base sin decisión de PO.
- Sustentación tiene datos/API backend; su editor frontend sigue pendiente en
  el frente de Expedientes de Joseph. No pedir rehacer backend por ese placeholder.
- Tipos de resolución no son un catálogo cerrado confirmado; docente no tiene
  escuela propia. No inventar esas restricciones.
- Alta/edición general de Expedientes conserva deuda frontend de adaptación al
  API unificado. Joseph debe alinear su cliente; no revertir el backend al DTO
  antiguo para hacer pasar pruebas simuladas.
- Búsqueda actual por número de resolución funciona en cliente sobre el array
  completo. Filtros/paginación servidor son una mejora de volumen, no una API
  ausente que impida empezar QA.

Entregar la implementación según el flujo del equipo backend, Swagger/OpenAPI
actualizado, decisiones pendientes explícitas,
comandos/resultados de pruebas de integración y perfil/configuración de QA
sin secretos. El cierre requiere probar con API real, fixtures de autorización
y datos conocidos; las pruebas Playwright con respuestas controladas verifican
frontend y no acreditan por sí solas la implementación backend.

## 6. Contrato común de errores para Swagger y frontend

Content-Type: application/json. Usar el estado HTTP correspondiente, nunca 200
para representar un rechazo. Esquema `ApiError`:

```json
{
  "timestamp": "2026-10-31T15:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Revisa los datos enviados",
  "validationErrors": {
    "number": "El número es obligatorio"
  }
}
```

Campos obligatorios: timestamp (string fecha/hora), status (entero), error y
message (strings), validationErrors (objeto campo → string; {} sin errores por
campo). Publicar respuestas 400 validación, 401 autenticación, 403 autorización,
404 recurso inexistente, 409 conflicto y 500 fallo interno donde correspondan.
Los 412/428 y 413/415 solo se agregan al implementar las ampliaciones del apartado 4.
Swagger debe describir Bearer JWT para las rutas protegidas, cuerpos de solicitud,
respuestas de éxito/error y nulabilidad sin cambiar los contratos que ya consume
frontend.
