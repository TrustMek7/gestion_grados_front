# Autenticación e Inicio de Paulo

Implementación y revisión actualizada al 2 de noviembre de 2026. Rama
`feature/qa-autenticacion-inicio`, creada desde `develop` en un checkout separado.
El trabajo S9 anterior permanece en su checkout. No se modificó código backend.
Los PR #7 y #8 ya están en develop y se integraron a esta rama resolviendo
los conflictos de AuthProvider y http-client. Para enviar al equipo backend,
usar solo `PARA_BACKEND_QA.md`, que contiene el contrato completo. Ese pedido
ya fue atendido en backend main `11f1b03` en sus ajustes compatibles; el OpenAPI
de referencia es ahora 1.2.0. Adjuntos y ETag siguen como propuestas separadas.

## Funciones frontend implementadas

- La identidad entregada por Google solo abre sesión después de una respuesta
  válida de `GET /auth/me`: usuario activo, `ADMIN_GT` y correo institucional.
- No se asignan permisos por defecto cuando la API falla. Se distinguen acceso
  denegado, sesión vencida y error temporal; se eliminan las credenciales rechazadas.
- Al recargar se revalida la sesión con backend antes de mostrar contenido protegido.
  También se revalida al recuperar foco. Un 401/403 en cualquiera de los dos clientes
  HTTP invalida la sesión correspondiente.
- El vencimiento respeta el menor plazo entre el JWT, la sesión de 30 minutos y el
  plazo ya guardado; recargar no extiende la sesión. Cerrar sesión elimina el token.
- La demostración queda limitada al desarrollo y pruebas aisladas. Los builds de
  QA/producción no permiten abrir sesión con la demostración. `VITE_AUTH_MODE=real`
  también permite forzar ese comportamiento al ejecutar Vite en desarrollo.
- El panel usa los agregados reales de `/dashboard`, sin recalcularlos desde la
  tabla local ni reemplazar fallos por datos ficticios. Usa los nombres reales
  `statusDistribution`, `upcomingDefenses` y `recentExpedients`.
- Filtros por año de ingreso y escuela real, estados adicionales, tablas con
  enlaces, estados de carga/vacío/error, reintento y actualización al recuperar foco.
- Se validan las respuestas incompletas o inconsistentes antes de renderizarlas.
  Los clientes HTTP comparten la misma URL base: `VITE_API_BASE_URL` tiene
  precedencia y `VITE_API_URL` queda como compatibilidad.

## Contratos exactos para backend

El archivo `CONTRATO_AUTH_DASHBOARD.openapi.json` contiene esquemas OpenAPI 3.0.3
de rutas, parámetros, campos, nulabilidad y errores. Estas tres rutas ya existen:
se solicitan los ajustes que se indican, no su creación desde cero.

Base: `https://<host-backend>/api/v1`. Todas requieren:

```http
Authorization: Bearer <Google ID token JWT>
Accept: application/json
```

### GET /auth/me

Sin body ni parámetros. Respuesta 200:

```json
{
  "id": 7,
  "email": "paulo@unsa.edu.pe",
  "fullName": "Paulo QA",
  "googleSubject": "identificador-de-google",
  "role": "ADMIN_GT",
  "active": true
}
```

`googleSubject` puede ser nulo; los otros campos son obligatorios. El frontend
solo concede acceso con `active: true`, el rol operativo autorizado y correo
institucional. El backend debe hacer cumplir esas condiciones en las rutas
protegidas, además de verificar firma, emisor, audiencia, vencimiento y las
condiciones institucionales del JWT. No basta ocultar botones en frontend.

- 401: token ausente, inválido o vencido.
- 403: identidad válida que no corresponde a un administrativo registrado,
  activo y autorizado.
- 500: fallo interno; nunca debe equivaler a autorización.

No se necesita inventar un POST /login o una API de contraseña: se reutiliza el
ID token que entrega Google y la validación de usuario de la API existente.

### GET /catalogs/schools

Sin body. Respuesta 200:

```json
[
  { "id": 5, "name": "Ingeniería de Sistemas", "active": true }
]
```

El ID numérico se envía como `schoolId`; el nombre no sustituye al ID. Si no hay
escuelas la respuesta es `[]`. El formulario permite consultar todas sin filtro.

### GET /dashboard

Ejemplo: `GET /dashboard?year=2026&schoolId=5`.

- `year`: entero de cuatro dígitos, año de inicio del expediente. Omitir para todos.
- `schoolId`: entero positivo del catálogo, escuela del graduando. Omitir para todas.
- Ambos filtros combinados se aplican a todos los agregados y listas.
- Sin body. Parámetro inválido: 400 con el contrato de error siguiente.

Respuesta de ejemplo sin datos:

```json
{
  "total": 0,
  "active": 0,
  "observed": 0,
  "defended": 0,
  "statusDistribution": {},
  "upcomingDefenses": [],
  "recentExpedients": [],
  "asOfDate": "2026-10-30",
  "timeZone": "America/Lima"
}
```

Los siete primeros campos ya existen. `asOfDate` y `timeZone` son las adiciones
solicitadas para conocer el corte exacto; el frontend admite temporalmente su ausencia.
Los conteos son enteros no negativos del conjunto completo, no de una página.

Reglas de aceptación propuestas para ratificar con PO/backend:

| Campo | Cálculo |
| --- | --- |
| total | Cantidad de expedientes que cumplen ambos filtros. |
| active | Registrado + En trámite + Observado, consistente con la definición previa de la interfaz. Ratificar este criterio con PO. |
| observed | Expedientes cuyo estado se clasifica como observado; actualmente se reconoce el nombre que contiene observ sin distinguir mayúsculas. |
| defended | Fecha de sustentación hasta el corte inclusive y resultado registrado, distinto de vacío/nulo y Pendiente. |
| statusDistribution | Mapa nombre de estado → cantidad; suma igual a total. Estados adicionales se conservan; sin estado se representa por clave vacía. |
| upcomingDefenses | Máximo 5 pendientes con fecha desde el corte inclusive; ordenar por fecha ASC e ID ASC. |
| recentExpedients | Máximo 8; updatedAt DESC, nulos al final y desempate por ID DESC. |

Las listas contienen el DTO `ExpedientApiModels.Summary` existente. El esquema
OpenAPI enumera sus campos. Para renderizar, el front requiere al menos `id`,
`number`, `graduateName`; utiliza además `schoolName`, `statusName`,
`defenseDate` y `updatedAt`, que pueden ser nulos. Las fechas usan `YYYY-MM-DD`;
la actualización usa fecha/hora ISO. No cambiar los nombres de estas listas por
`upcoming`, `recent` o `distribution`.

### Errores comunes

```json
{
  "timestamp": "2026-10-30T18:00:00Z",
  "status": 403,
  "error": "Forbidden",
  "message": "El usuario no está autorizado",
  "validationErrors": {}
}
```

Usar HTTP 400/401/403/500 según corresponda. El estado HTTP es la autoridad;
devolver 200 con un mensaje de rechazo no es un contrato de autorización válido.

## Qué prueba una persona y qué se automatiza

| Comprobación | Ejecución |
| --- | --- |
| Elegir cuenta y completar Google/MFA | Persona en la prueba de humo del proveedor real. |
| Respuesta de UI ante autorizado/no registrado/inactivo/rol incorrecto/401/403/500 | Playwright automático con respuestas controladas. |
| Que el backend valida realmente JWT y usuarios | Pruebas de integración backend con fixtures de usuarios y JWT de prueba; pruebas API contra QA. Las respuestas simuladas de frontend no lo demuestran. |
| Recuperación de sesión, vencimiento, cierre y rechazo de contenido protegido | Playwright automático. |
| SQL ↔ API de dashboard | Script automático de solo lectura; usa psql dentro de Docker. |
| API ↔ tarjetas reales de dashboard | Playwright automático con sesión real capturada una vez. |
| Revisión visual final y aceptación del criterio de activos | QA/PO, apoyado por pruebas de escritorio/móvil. |

No hace falta que una persona pruebe manualmente todas las cuentas en cada ejecución.
Para automatizar no registrado/inactivo en backend, el equipo backend puede preparar
usuarios sintéticos y JWT controlados en su entorno de test. No debe desactivar la
cuenta real de Paulo para ejecutar una prueba negativa.

## Instrucciones de ejecución

Ejecutar desde el checkout de `feature/qa-autenticacion-inicio`. Dependencias:
`npm ci`, Edge instalado, frontend y API disponibles. No subir `.auth` al repositorio.

Pruebas de interfaz/contrato y regresión:

```powershell
npm run check
$env:PLAYWRIGHT_CHANNEL='msedge'
# Opcional si 4173 está ocupado:
$env:PLAYWRIGHT_PORT='4183'
npm run test:e2e
```

Las pruebas levantan su propio Vite en 4173 (o PLAYWRIGHT_PORT) y usan demostración o respuestas
controladas según el caso. No requieren entrar a Google manualmente.

Prueba integrada con el backend real:

```powershell
# Terminal 1
npm run dev -- --host localhost --port 5173 --strictPort

# Terminal 2
npm run qa:login
npm run qa:auth:api -- --session
npm run qa:dashboard:db -- --year=2026 --ui
```

`qa:login` abre Edge para ingreso manual, valida /auth/me y guarda solamente la
sesión de esta aplicación en `.auth/qa-session.json`. La ventana se cierra
automáticamente al terminar. Cuando venza la sesión debe repetirse ese comando.
No se exportan cookies de Google ni el perfil de Edge.

Sin verificar navegador, la comparación SQL/API también puede ejecutarse así
contra el backend de desarrollo:

```powershell
npm run qa:dashboard:db -- --year=2026 --session
npm run qa:dashboard:db -- --year=2026 --school-id=5 --session
npm run qa:auth:api
```

El backend actual protege también las lecturas en dev. Usar una sesión vigente
con `--session` (SQL/API), `--ui` (incluye navegador) o `QA_API_TOKEN`.
Variables disponibles: `QA_API_URL`, `QA_FRONTEND_URL`, `QA_AUTH_FILE`,
`QA_DB_CONTAINER`, `QA_DB_USER` y `QA_DB_NAME`.
La consulta SQL usa una transacción de solo lectura y no modifica datos.
Ejecutarla sobre una base estable de QA para evitar diferencias por cambios
concurrentes durante la comparación.

`docker ps` lista contenedores. La lectura de tablas se hace con
`docker exec grado-db psql ...`; el script ya ejecuta esa consulta y compara
automáticamente los resultados. Devuelve código 1 si hay diferencias.

Reportes: `.cache/qa/dashboard-db-report.json` y `.cache/qa/auth-api-report.json`.
El primero distingue comparación SQL/API de comparación API/interfaz.

## Hallazgos históricos anteriores a backend main 11f1b03

Con el backend anterior a la actualización del 2/11 y los datos de 2026:

- SQL con el criterio de activos de la interfaz: total 10, activos 6, observados 2,
  sustentados 4. La API devuelve total 10, activos 8, observados 2, sustentados 4.
  Incluye dos Sustentado como activos. Ratificar y unificar el criterio.
- Hay empate en updatedAt de varios expedientes. El backend no define desempate
  por ID y devuelve otra selección/orden de recientes. Acordar el desempate
  determinista solicitado antes de considerar esa comparación aprobada.
- /dashboard no devuelve asOfDate/timeZone y usa LocalDate.now() del servidor.
  Solicitar el corte de negocio explícito en America/Lima.
- En el perfil dev, /auth/me sin token devuelve 404 y /dashboard sin token 200.
  No cumplen los controles de QA de 401. Verificar con el perfil protegido que se
  desplegará; no confundir la configuración permisiva de dev con autorización de QA.
- Un token malformado sí produjo 401. La sesión real de Paulo produjo 200 con
  usuario institucional activo ADMIN_GT.
- Las tarjetas del frontend coincidieron con la API real. El frontend no corrigió
  ni ocultó por su cuenta las diferencias de reglas encontradas en backend.

Después de integrar S9 se aprobaron lint/compilación y los 97 casos de la suite
general en una misma ejecución con Edge, puerto 4183. Los PR originales se
verificaron por separado: 48 casos en #7 y 74 en #8. Las pruebas nuevas cubren
intercambio de cargos, preservación de cambios ajenos, conflicto del borrador,
guardados paralelos, eliminación de asesor y reversión/eliminación de sorteos.
El límite total de cada test es ahora 90 segundos para incluir el arranque de
Vite/Edge; las aserciones funcionales mantienen sus límites, incluido el de
20 segundos para comprobar la alerta de timeout del catálogo.
La comparación real SQL/API conserva diferencias pendientes, por lo que no se
declara aprobado el dashboard completo de negocio ni el entorno de autorización QA.
