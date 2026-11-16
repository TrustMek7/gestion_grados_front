# S9 · Fase 0 — Descubrimiento (S9-09 / S9-10)

> Documento histórico del 27/10. Actualización 31/10: los PR #7 y #8 están en
> develop. Autenticación y URL base ya se corrigieron en la rama de Paulo.
> Usar `PARA_BACKEND_QA.md` para el estado/contrato vigente; los diagnósticos
> iniciales que siguen no constituyen un pedido actual de implementación.

> **Estado:** S9-09 implementado en el front. S9-10 commits 1–7 implementan el CRUD de resoluciones, su integración al detalle y sorteos backend. Sustentación backend y aprobación de plan siguen pendientes. `gestion_grados_back` no se modificó.
> **Fecha:** 2026-10-27
> **Repo front:** `gestion_grados_front`
> **Rama actual:** `feature/S9-09-registro-asesor-jurados`, creada desde `origin/develop`.
> **Punto de partida:** `origin/develop` = `99affa7` (`Merge branch 'feature/integracion-expedientes-backend' into develop`). No existe rama local `develop`.
> **Fuentes:** código real del front y del back. Donde el plan y el repo difieren, **prevalece el repo**.

---

## 0. Resumen ejecutivo

1. **El back ya expone lo necesario para asesor, jurado, resoluciones y sorteos**, incluido el agregado atómico `PUT /api/v1/expedients/{id}/academic`.
2. **S8 ya está mergeado** (`feature/S8-08-registro-edicion-expedientes` es ancestro de `origin/develop`). Alta y edición de expediente usan el back real mediante los servicios nuevos de `src/features/expedientes/api/*` y `src/shared/api/*`.
3. **Listado y detalle usan el back real:** `GET /expedients/search` alimenta el listado y los expedientes con `backendId` cargan `GET /expedients/{id}/detail`; asesor y jurado se guardan con `PUT /academic`. Los DEMO conservan sus paneles locales.
4. **Resuelto en S9-09:** el `id` numérico se conserva en `Dossier.backendId`, `shared/api` envía JWT, el catálogo real de docentes se usa en asesor/jurado y se retiraron las llamadas a endpoints inexistentes.
5. **Deuda S8 registrada, no corregida:** `updateStatus` y `save()` siguen con contratos incorrectos y están documentados en `docs/S9_PENDIENTES_BACK.md` (D-S8-01 y D-S8-02) para ticket aparte.
6. **Rama de referencia no mergeada:** `origin/feature/expedientes` contiene `BackendDossierDetail` y `BackendAcademicEditor`; se tomó como referencia de diseño, sin copiarla completa.

---

## 1. Reglas de trabajo confirmadas

- No se modifica nada en `gestion_grados_back`; solo lectura.
- Todo el código nuevo vive en `gestion_grados_front`.
- Se reutilizan los patrones reales del repo, no los nombres de la matriz.
- No se inventan endpoints ni campos. Lo faltante se documenta en `docs/S9_PENDIENTES_BACK.md`.
- Fixes de infraestructura (JWT, ID numérico, endpoints) van en commits separados de las features.
- Antes de PR: `npm run lint`, `npm run build` y pruebas existentes.
- No se mezcla S9-10 (resoluciones, sorteos, plan de tesis, sustentación) en S9-09.

---

## 2. Front: estado y convenciones reales

### 2.1 Nomenclatura: matriz vs repo

| Matriz (MTR) | Archivo real |
|---|---|
| `ExpedienteDetallePage.tsx` | `src/features/expedientes/DossierDetailPage.tsx` |
| `ExpedienteFormPage.tsx` | `src/features/expedientes/DossierFormPage.tsx` |
| `ResolucionesPage.tsx` | **No existe.** Solo `academic/ResolutionPanel.tsx` embebido |
| `DocentesPage.tsx` | `src/features/docentes/TeachersPage.tsx` (mock) |
| Sección asesor/jurado | `src/features/expedientes/academic/AssignmentPanel.tsx` |
| Sección sorteos | `src/features/expedientes/academic/DrawPanel.tsx` |

### 2.2 Routing y control de acceso

- Rutas en `src/app/App.tsx`: `/login`, `/inicio`, `/expedientes`, `/expedientes/nuevo`, `/expedientes/:id`, `/expedientes/:id/editar`, `/docentes`, `/docentes/:id`, `/reportes`, `/administracion`.
- `RequireAuth` solo exige sesión `authenticated`; **no hay autorización por rol ni `PermissionGate`**.
- Menú en `src/app/navigation.ts`; no hay entrada de "Resoluciones".
- Sesión: `AuthProvider` + `mock-session.ts`. Guarda `{ user: { name, email, role } }` en `sessionStorage` (`unsa.mock-session`) y el JWT en `unsa.auth-token`.
- `signInWithGoogle` guarda el credential como token, consulta `/auth/me` con timeout de 8 s y, si falla, usa los datos del JWT. El rol por defecto es `ADMIN_GT`.
- El back solo conoce el rol `ADMIN_GT`; no hay RBAC granular. El gating de S9-09 debe ser de UI leyendo `useAuth().state.user?.role === 'ADMIN_GT'`.

### 2.3 Dos clientes HTTP (deuda vigente)

| Cliente | Archivos | Token | Uso actual |
|---|---|---|---|
| A. `shared/api` | `src/shared/api/config.ts`, `http-client.ts` | **Sí**: `getAuthToken()` lee `unsa.auth-token` | Servicios nuevos de S8: `expedients-service`, `graduates-service`, `research-works-service`, `catalogs-service`, `use-catalogs` |
| B. `services/api.ts` | `src/services/api.ts` | **Sí**: `getStoredToken()` lee `unsa.auth-token` | `DossierProvider`, auth (`/auth/me`), `catalogsApi`, dashboard (sin uso real), legado académico |

- `shared/api` normaliza errores a `ApiError` con `validationErrors`, `error`, `status`, `timestamp`; también tiene `NetworkError`. Es el patrón recomendado para lo nuevo.
- `services/api.ts` lanza un `ApiError` **distinto** (solo `status` + `message`) y no expone `validationErrors`.
- Variables de entorno:
  - `shared/api/config.ts` lee `VITE_API_BASE_URL`.
  - `services/api.ts` lee `VITE_API_URL` (con fallback a `http://localhost:8080/api/v1`).
  - `.env.example` documenta `VITE_API_BASE_URL`. La inconsistencia sigue abierta.
- URLs en `shared/api/config.ts`: `expedients`, `expedients/{id}/detail`, `expedients/{id}/academic`, `graduates`, `research-works`, `catalogs/schools`, `degree-modalities`, `expedient-statuses`, `catalogs/teachers`. **Siguen fuera** `resolutions`, `expedient-advisors`, `jury-members`, `jury-draws`, `jury-draw-members`, `auth/me` (no se usan en S9-09 porque la escritura es atómica vía `/academic`).
- **Convención nueva (S8):** tipos de contrato en `features/expedientes/api/api-types.ts`; funciones de servicio en `features/expedientes/api/*-service.ts`; mappers en `expedient-mappers.ts`; hooks en `hooks/`; componentes de formulario en `form/`.

### 2.4 Estado y datos

- No hay React Query/SWR/Redux/Vitest. Estado global vía contextos y `sessionStorage`.
- `Dossier` (`src/features/expedientes/types.ts`) **ya tiene** `backendId?: number`.
- `backend-mapper.ts` mapea `backendId: summary.id` y conserva el número en `id`.
- `DossierProvider`:
  - Consulta **solo** `/expedients/search` (una petición) para listar.
  - El detalle real se carga en `BackendDossierDetail` con `GET /expedients/{backendId}/detail`.
  - `save()` persiste localmente y luego intenta sincronizar en segundo plano; los errores solo se registran con `console.warn`.
  - `saveAcademic()` solo persiste localmente para DEMO; ya no intenta sincronizar asesor/jurado.
  - `canSync` exige `isBackendSyncEnabled()`, sesión autenticada y token real.
- Los registros del back **reemplazan** a los de demostración en el listado; no se mezclan.
- `saveAcademic` (S9-09):
  - Ya no llama a `updateAdvisor`, `updateJury` ni `updateDefense`; esos métodos se eliminaron de `services/api.ts`.
  - Los expedientes del back usan `PUT /expedients/{backendId}/academic` desde `BackendDossierDetail`.
- `save()` (deuda S8, ticket aparte):
  - Sigue enviando un payload con `graduate` anidado y `degree`, mientras `ExpedientRequest` del back espera `graduateId`, `modalityId`, `statusId`, `createdById`, `updatedById`.
  - Solo se usa desde el formulario DEMO (`DossierMockFormPage`); en navegador real intenta llamar al back y falla en silencio.
- `updateStatus` (deuda S8, ticket aparte):
  - `DossierDetailPage` usa el modal de estado y llama a `updateStatus(record.id, nextStatus, observations)`.
  - `DossierProvider` ejecuta `PATCH /expedients/{number}/status` con `{ status, observations }`.
  - El back real exige `PATCH /expedients/{numericId}/status` con `{ statusId }`.
  - En develop, el modal puede mostrar “guardado” local aunque el back rechace la petición.
  - Ambos puntos están documentados en `docs/S9_PENDIENTES_BACK.md` → «Deuda S8 en front».

### 2.5 Integración S8 ya mergeada

- Alta (`DossierFormPage` → `ExpedientForm`):
  - Catálogos reales con `useCatalogs` (`/catalogs/schools`, `/catalogs/degree-modalities`, `/catalogs/expedient-statuses`).
  - Egresados con `listGraduates` / `createGraduate`.
  - Expediente con `createExpedient`.
  - Trabajo de investigación con `createResearchWork`.
  - Manejo de errores 400/409/404 y recuperación si falla el título.
- Edición (`ExpedientEditForm`):
  - Carga `GET /expedients/{id}`, `GET /graduates/{id}`, `GET /research-works`.
  - Guarda por operaciones separadas con `PUT /expedients/{id}`, `PUT /graduates/{id}`, `POST/PUT /research-works`.
  - Conserva `createdById` / `updatedById` del expediente.
- Listado y detalle:
  - `DossierProvider` usa `GET /expedients/search`.
  - Los expedientes con `backendId` montan `BackendDossierDetail`: datos generales reales, asesor/jurado reales y placeholders neutrales para S9-10.
  - Los expedientes DEMO conservan el detalle y los paneles mock.

### 2.6 Módulo académico existente (mock)

| Archivo | Qué hace hoy |
|---|---|
| `academic/AssignmentPanel.tsx` | Asesor (docente + resolución) y 4 cargos de jurado + resolución; guarda con `saveAcademic` |
| `academic/ResolutionPanel.tsx` | Lista, búsqueda por número, alta/edición de resolución con “referencia PDF” (solo nombre/tamaño) |
| `academic/DrawPanel.tsx` | Alta/edición de sorteo con docentes y resolución |
| `academic/DefensePanel.tsx` | Sustentación |
| `academic/academic-model.ts` | `academicData`, `validateAcademic`, `isAcademicData` |
| `academic/AcademicFields.tsx` | `TeacherSelect` desde `mockTeachers`, `ResolutionSelect`, `Feedback` |

- Enums mock en **Title Case** (`academic/types.ts`): `Presidente|Secretario|Vocal|Accesitario` y `Asesor|Jurado|Sorteo|Otro`.
- Docentes mock con IDs string (`DOC-001…`) desconectados de los IDs numéricos del back.
- La validación mock es más estricta que el back en algunos puntos (exige resolución de tipo coherente, ≥1 docente por sorteo). No es contrato.
- `AssignmentPanel` no conoce `backendId` ni el detalle del back; para un expediente real muestra formularios vacíos y guarda solo en la pestaña.

### 2.7 UI compartida disponible

`src/shared/ui/`: `Badge`, `Brand`, `Button`, `Card`, `EmptyState`, `InputField`, `PageHeader`, `SelectField`.

- **No hay** `Modal`, `Table`, `Toast`, `Combobox/Autocomplete`, `Dialog` reutilizable.
- `DossierDetailPage` tiene un modal inline para el cambio de estado (no reutilizable).
- Estilos: Tailwind v4 + tokens (`brand`, `outline`, `canvas`, `muted`, `danger`, `success`, `warning`, `info`). Foco visible global en `src/styles/index.css`.
- Componentes accesibles: labels asociados, `aria-invalid`, `aria-describedby`, `role="alert"` / `role="status"`, foco en resumen de errores.

### 2.8 Hooks, formularios y pruebas

- Patrón de datos: `useEffect` + `AbortController` + estados `loading/error/data` + `reload()` (`hooks/use-catalogs.ts`). Timeout manual de 15 s.
- Formularios: estado local, `noValidate`, validación propia y `mapApiErrorToFormErrors` (`form-validation.ts`). Errores en resumen `role="alert"` + campos con `aria-invalid`.
- **No hay Vitest/Jest/MSW/Testing Library.** Solo **Playwright** (`tests/*.spec.ts`, `playwright.config.ts`).
- `package.json` **no tiene script `test`**; el disponible es `npm run test:e2e`. El plan pide `npm test`: hay que decidir si se agrega alias o se corrige el plan.
- En tests, `isAutomatedTest()` desactiva la sincronización con el back; las pruebas de contrato la activan con `sessionStorage['unsa.e2e-backend'] = '1'` y mockean rutas con `page.route`.
- `tests/expedientes-backend.spec.ts` ya prueba el listado real, catálogos no reconocidos y fallo del servidor.
- `tests/expedientes.spec.ts` ya prueba alta/edición real, 400/409, catálogos caídos, timeout y formulario DEMO.

---

## 3. Back: contratos reales (solo lectura)

### 3.1 Convenciones generales

- Prefijo global `/api/v1`.
- Errores (`GlobalExceptionHandler`): `{ timestamp, status, error, message, validationErrors }`. `400` validación/negocio, `404` recurso, `409` conflicto, `401/403` seguridad.
- **No hay paginación en ningún endpoint**: todos devuelven arrays completos.
- Fechas `yyyy-MM-dd`. “Hoy” en `America/Lima` para reglas de sorteo/sustentación.
- Auditoría: `expedient.updatedBy/updatedAt` se actualizan en el reemplazo académico; las tablas hijas solo tienen `created_at` y no se exponen. No hay historial de cambios.
- Seguridad:
  - `dev/test`: casi todo `permitAll`, **excepto** `POST/PUT/PATCH/DELETE /api/v1/expedients/**`, que exige JWT.
  - `prod`: todo autenticado salvo health y Swagger.
  - No hay `@PreAuthorize` ni distinción de roles.
- Swagger: `http://localhost:8080/api/docs` y OpenAPI en `/api/docs/openapi.json`.

### 3.2 Docentes

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/teachers` | `TeacherResponse[]` |
| GET | `/teachers/{id}` | `TeacherResponse` |
| POST | `/teachers` | `TeacherResponse` (201) |
| PUT | `/teachers/{id}` | `TeacherResponse` |
| DELETE | `/teachers/{id}` | 204 |
| GET | `/teachers/{id}/history` | `TeacherHistoryResponse[]` |
| GET | `/catalogs/teachers` | `CatalogTeacherResponse[]` |

```ts
interface TeacherResponse {
  id: number
  documentNumber: string | null
  fullName: string
  email: string | null
}
interface CatalogTeacherResponse {
  id: number
  fullName: string
  email: string | null
  documentNumber: string | null
}
```

- **No hay búsqueda, filtro ni paginación.** El filtro por nombre/DNI debe hacerse en cliente.
- **El docente no tiene escuela** en la tabla `teachers`; no se puede filtrar por escuela.
- `TeacherRequest`: `documentNumber` ≤30, `fullName` obligatorio ≤200, `email` válido ≤150.
- Recomendado para selectores: `GET /catalogs/teachers` (pensado para asignaciones).

### 3.3 Asesor del expediente

| Método | Ruta |
|---|---|
| GET | `/expedient-advisors` |
| GET | `/expedient-advisors/{id}` |
| POST | `/expedient-advisors` |
| PUT | `/expedient-advisors/{id}` |
| DELETE | `/expedient-advisors/{id}` |

```ts
interface ExpedientAdvisorRequest {
  expedientId: number
  teacherId: number
  resolutionId?: number | null
  assignedAt?: string | null   // yyyy-MM-dd
}
interface ExpedientAdvisorResponse extends ExpedientAdvisorRequest {
  id: number
}
```

- Recurso aparte, no embebido.
- **Sin restricción de unicidad** en BD: se pueden crear varios asesores por expediente. El `detail` devuelve **solo el más reciente**.
- `200/201`; `404` si expediente/docente/resolución no existen.
- Para S9-09 se usará el agregado académico (0 o 1 asesor), no este CRUD.

### 3.4 Jurados del expediente

| Método | Ruta |
|---|---|
| GET | `/jury-members` |
| GET | `/jury-members/{id}` |
| POST | `/jury-members` |
| PUT | `/jury-members/{id}` |
| DELETE | `/jury-members/{id}` |

```ts
type JuryRole = 'PRESIDENTE' | 'SECRETARIO' | 'VOCAL' | 'ACCESITARIO'
interface JuryMemberRequest {
  expedientId: number
  teacherId: number
  resolutionId?: number | null
  juryRole: JuryRole
}
interface JuryMemberResponse extends JuryMemberRequest {
  id: number
}
```

Reglas reales:
- Un docente no puede repetirse en el jurado del mismo expediente → `409` en el CRUD; `400` en `/academic`.
- Un cargo no puede repetirse en el mismo expediente → `409` en el CRUD; `400` en `/academic`. No exige que exista presidente.
- **No** hay mínimo/máximo de miembros, ni exigencia de 3 titulares + 1 accesitario.
- Roles exactos en MAYÚSCULAS; el front mock usa Title Case → requiere mapeo en una sola capa.

### 3.5 Resoluciones

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/resolutions` | `ResolutionResponse[]` |
| GET | `/resolutions/{id}` | `ResolutionResponse` |
| POST | `/resolutions` | `ResolutionResponse` (201; 409 número duplicado) |
| PUT | `/resolutions/{id}` | `ResolutionResponse` (409) |
| DELETE | `/resolutions/{id}` | 204 |

```ts
interface ResolutionRequest {
  expedientId: number
  number: string                 // obligatorio, ≤100
  resolutionDate?: string | null // yyyy-MM-dd
  resolutionType?: string | null // texto libre ≤50
  fileUrl?: string | null
}
interface ResolutionResponse extends ResolutionRequest {
  id: number
}
```

- **`resolutionType` NO es enum**: es `VARCHAR(50)` libre. En el seed se usan `Asesor`, `Jurado`, `Sorteo`, `Sustentación`, `Título`; el front mock usa `Asesor/Jurado/Sorteo/Otro`. **No hay catálogo oficial.**
- Unicidad: `(expedient_id, number)` case-insensitive a nivel de servicio. No es robusto ante concurrencia.
- **No hay filtro por expediente, ni búsqueda por número, ni paginación.** El listado devuelve todas las resoluciones de todos los expedientes.
- Búsqueda por número de resolución: `GET /expedients/search?search=` **sí** matchea `r.number`, pero devuelve **expedientes**, no resoluciones.
- **No hay endpoint de subida/descarga.** `fileUrl` es un `TEXT` que se envía como string. `multipart` está configurado solo para importación XLSX.

### 3.6 Sorteo de jurados

| Método | Ruta |
|---|---|
| GET/POST | `/jury-draws`, `/jury-draws/{id}` (GET, PUT, DELETE) |
| GET/POST | `/jury-draw-members`, `/jury-draw-members/{id}` (GET, PUT, DELETE) |

```ts
interface JuryDrawRequest {
  expedientId: number
  resolutionId?: number | null
  drawDate?: string | null // yyyy-MM-dd
}
interface JuryDrawResponse extends JuryDrawRequest { id: number }

interface JuryDrawMemberRequest {
  juryDrawId: number
  teacherId: number
}
interface JuryDrawMemberResponse extends JuryDrawMemberRequest { id: number }
```

Reglas:
- `drawDate` no anterior al inicio del expediente → `409`.
- `drawDate` no posterior a hoy → `409`.
- No se exige resolución.
- `juryDrawMember`: `(jury_draw_id, teacher_id)` único en BD → `409` en duplicado.

### 3.7 Expediente, detalle y estado

| Método | Ruta | Notas |
|---|---|---|
| GET | `/expedients` | array de `ExpedientResponse` |
| GET | `/expedients/{id}` | `ExpedientResponse` |
| GET | `/expedients/search` | `?search&schoolId&statusId&modalityId&year` → `Summary[]` |
| GET | `/expedients/{id}/detail` | `Detail` (resoluciones, asesor, jurado, sorteos, sustentación) |
| POST | `/expedients` | 201/409 |
| PUT | `/expedients/{id}` | 200/409 |
| PATCH | `/expedients/{id}/status` | `{ statusId: number }` |
| DELETE | `/expedients/{id}` | 204 |

```ts
interface ExpedientSummary {
  id: number
  number: string
  startDate: string
  graduateId: number
  graduateName: string | null
  documentNumber: string | null
  schoolId: number | null
  schoolName: string | null
  academicProgram: string | null
  modalityId: number | null
  modalityName: string | null
  statusId: number | null
  statusName: string | null
  researchTitle: string | null
  defenseDate: string | null
  defenseResult: string | null
  updatedAt: string | null
  researchWorkId: number | null
  researchWorkType: string | null
  graduateFirstNames: string | null
  graduateLastNames: string | null
  createdByName: string | null
  updatedByName: string | null
}

interface ExpedientDetail {
  summary: ExpedientSummary
  resolutions: Array<{ id: number; number: string; date: string | null; type: string | null; fileUrl: string | null }>
  advisor: { id: number; teacherId: number; teacherName: string; resolutionId: number | null; resolutionNumber: string | null; assignedAt: string | null } | null
  jury: Array<{ id: number; teacherId: number; teacherName: string; role: string; resolutionId: number | null; resolutionNumber: string | null }>
  draws: Array<{ id: number; date: string | null; resolutionId: number | null; resolutionNumber: string | null; teachers: Array<{ teacherId: number; teacherName: string }> }>
  defense: { id: number; date: string | null; result: string | null } | null
}
```

- **Este `detail` es la fuente de lectura natural para S9-09.**
- `GET /expedients/search` matchea número de expediente, nombres/documento del graduando, título, escuela, programa, número de resolución, asesor y jurado (por nombre).
- El back **no** devuelve `degree`, `observations`, `createdById` ni `updatedById` en `Summary`. El tipo `BackendExpedientSummary` de develop los declara de más y omite `researchWorkId`, `researchWorkType`, `graduateFirstNames`, `graduateLastNames`. No rompe en runtime, pero el contrato TS está desalineado.
- `PATCH /status` espera `{ statusId }` y un `id` numérico. Develop envía `{ status, observations }` y el número. **Incompatible.**

### 3.8 Endpoint agregado de escritura académica (clave para S9)

`PUT /api/v1/expedients/{id}/academic` — **reemplazo total, no parche**.

```ts
interface AcademicRequest {
  resolutions: ResolutionInput[]        // obligatorio (puede ser [])
  advisor: AdvisorInput | null
  jury: JuryInput[] | null              // null elimina; lista vacía explícita → 400
  draws: DrawInput[]                    // obligatorio (puede ser [])
  defense: DefenseInput | null
}

interface ResolutionInput {
  id?: number | null                    // si existe, debe pertenecer al expediente
  clientId?: string | null              // referencia temporal, única, no persistida
  number: string                        // obligatorio ≤100, único en el request
  date?: string | null
  type?: string | null                  // ≤50, libre
}
interface AdvisorInput {
  id?: number | null
  teacherId: number
  resolutionClientId?: string | null
  assignedAt?: string | null
}
interface JuryInput {
  id?: number | null
  teacherId: number
  role: string                          // PRESIDENTE | SECRETARIO | VOCAL | ACCESITARIO
  resolutionClientId?: string | null
}
interface DrawInput {
  id?: number | null
  date: string                          // obligatorio
  resolutionClientId?: string | null
  teacherIds: number[]                  // obligatorio (vacío permitido por validación)
}
interface DefenseInput {
  date: string
  result?: string | null                // ≤100
}
```

Reglas reales del reemplazo:
- Resoluciones: `id` repetido/ajeno → 400; número duplicado (case-insensitive) → 400; `clientId` vacío/duplicado → 400.
- Asesor: `teacherId` debe existir; `id` ajeno → 400.
- Jurado: `null` elimina; lista vacía explícita → 400; docente repetido → 400; rol inválido → 400; cargo repetido → 400.
- Sorteo: fecha entre `startDate` y hoy (Lima) → 400; docentes deben existir; docente repetido → 400.
- Sustentación: fecha ≥ inicio; fecha futura solo con resultado `Pendiente`.
- Resoluciones conservadas mantienen su `fileUrl` (no se acepta en este endpoint).
- Devuelve el `ExpedientDetail` actualizado.
- **Es la única vía atómica para asociar una resolución nueva a asesor/jurado/sorteo** mediante `clientId` → `resolutionClientId`.
- Limitaciones declaradas por el back: sin patrón de número, sin catálogo de tipos, sin validar tipo↔uso, sin garantía de unicidad concurrente, y el intercambio de docentes entre dos IDs de jurado conservados puede chocar con la UNIQUE.
- **Implicación S9-09:** al guardar solo asesor o jurado hay que reenviar `resolutions`, `draws` y `defense` del detalle; si se omite algo, se borra.

### 3.9 Catálogos

| Ruta | Respuesta |
|---|---|
| `/catalogs/schools` | `{ id, name, active }[]` |
| `/catalogs/degree-modalities` | `{ id, name, active }[]` |
| `/catalogs/expedient-statuses` | `{ id, name, active }[]` |
| `/catalogs/teachers` | `{ id, fullName, email, documentNumber }[]` |

### 3.10 Plan de tesis / aprobación

- **No existe** campo, estado, tabla, DTO ni endpoint. Búsqueda de `plan|aprob` en todo `src/main` sin coincidencias.
- `research_works` solo tiene `work_type` y `title`.
- RF-GT-P03 queda como **brecha total**.

---

## 4. Comparación de ramas remotas

| Rama | Tip | ¿Mergeada en develop? | Ahead/behind vs develop | JWT en `shared/api` | Conserva ID numérico | Elimina endpoints inexistentes | Conclusión |
|---|---|---|---|---|---|---|---|
| `origin/feature/integracion-backend` | `cc63677` | **Sí** | 0 / 29 | No (no tiene el cliente nuevo) | No | N/A | Histórica; solo auth/Google. No aporta a S9. |
| `origin/feature/integracion-expedientes-backend` | `14953e8` | **Sí** | 0 / 2 | **Sí** | **Sí** (`backendId`) | **No** | Es el origen del estado actual de develop: listado real + endpoints académicos inventados. |
| `origin/feature/expedientes` | `b752db7` | **No** | 11 / 4 | **Sí** | **Sí** | **Sí** (usa `/academic`) | Única referencia con detalle y editor académico reales. No mergear completa sin revisar; base antigua y 11 commits propios. |
| `origin/feature/S8-08-registro-edicion-expedientes` | `cc63473` | **Sí** | 0 / 14 | **Sí** | No | N/A | S8 cerrado: alta/edición real. No tiene detalle ni académico. |

Notas:
- El PR #5 mergeó `TrustMek7/feature/expedientes`, pero el tip actual de `origin/feature/expedientes` (`b752db7`) **no es ancestro** de develop: la rama remota fue reescrita/actualizada después del merge. Por eso aparece como no mergeada.
- `origin/feature/expedientes` resuelve (a) JWT, (b) `backendId` y (c) endpoints inexistentes, pero su base es `dfee930` (antigua) y toca exactamente los archivos que S9-09 necesitará. **No copiar archivos completos**; extraer solo patrones.
- `origin/feature/integracion-expedientes-backend` está mergeada y **no** resuelve (c): develop heredó `updateAdvisor/updateJury/updateDefense`.

---

## 5. Trazabilidad criterios ↔ contrato real

| CA / F | Cómo se cubre en el back | Estado front en develop |
|---|---|---|
| CA-06-01 seleccionar docente asesor | `PUT /academic` (`advisor.teacherId`) o `POST /expedient-advisors` | UI mock; no usa IDs reales |
| CA-06-02 resolución asociada | `advisor.resolutionClientId` o `resolutionId` | UI mock |
| CA-06-03 consultar después | `GET /expedients/{id}/detail` → `advisor` | **No se consume** |
| CA-07-01 registrar jurado | `PUT /academic` (`jury[]`) o `/jury-members` | UI mock |
| CA-07-02 cargos exactos | Enum `JuryRole` (MAYÚSCULAS) | UI usa Title Case, sin mapear |
| CA-07-03 resolución del jurado | `jury[].resolutionClientId` / `resolutionId` | UI mock |
| CA-08-01/02/03 sorteo + resolución | `PUT /academic` (`draws[]`) + `JuryDrawMember` | UI mock (fuera de S9-09) |
| CA-09-01 resolución vinculada | `POST /resolutions` con `expedientId` | UI mock (S9-10) |
| CA-09-02 buscar por número | **Parcial:** `/expedients/search` matchea número de resolución, pero devuelve expedientes | Búsqueda mock local (S9-10) |
| CA-09-03 resoluciones en el detalle | `detail.resolutions` | **No se consume** (S9-10) |
| F-GT-09.2 adjuntar documento | **Solo** `fileUrl` texto; sin subida | Solo nombre/tamaño en mock |
| RF-GT-P03 aprobación de plan | **No existe** | No existe |

---

## 6. Brechas (back y front)

### Back

| ID | Brecha | Impacto | Mitigación |
|---|---|---|---|
| B-01 | No existe “aprobación de plan de tesis” (RF-GT-P03) | No implementable | Documentar y consultar PO |
| B-02 | No hay subida/descarga de documentos; solo `fileUrl` string | F-GT-09.2 limitado | Campo URL opcional; no prometer archivo |
| B-03 | No hay paginación ni filtros en `/resolutions`, `/teachers`, `/jury-members` | Listados grandes | Paginación/búsqueda en cliente |
| B-04 | No hay búsqueda dedicada de resoluciones por número | CA-09-02 parcial | Filtrar `GET /resolutions` en cliente; usar `/expedients/search` para hallar expediente |
| B-05 | `resolutionType` es texto libre, sin catálogo | Enums “exactos” no existen | Lista propuesta solo como validación de UI |
| B-06 | `/expedient-advisors` sin unicidad por expediente | Riesgo de múltiples asesores | Usar `/academic` (0/1 asesor) |
| B-07 | No hay RBAC granular; solo `ADMIN_GT` autenticado | Control de acceso solo en UI | Gate por rol en front |
| B-08 | En `dev`, los CRUD de resoluciones/jurados/sorteos son `permitAll` | Inconsistencia de seguridad | No depender de ello; probar con JWT |
| B-09 | No hay historial de auditoría por cambio | RF-GT-21.6 parcial | Mostrar `updatedByName/updatedAt` del summary |
| B-10 | Intercambio de docentes entre jurados conservados puede chocar con UNIQUE | Edición avanzada de jurado | Evitar swaps en una sola llamada; documentar |
| B-11 | `draws[].teacherIds` vacío es aceptado por validación | UI mock exige ≥1 | Validar en front (más estricto) |

### Front

| ID | Brecha | Estado |
|---|---|---|
| F-01 | `Dossier` no guardaba `backendId` numérico | **Resuelto** en develop |
| F-02 | `DossierProvider` no lee `/detail`; el detalle y lo académico del back no se muestran | **Abierto** |
| F-03 | `shared/api` no enviaba JWT | **Resuelto** en develop |
| F-04 | Docentes mock desconectados del back | **Parcial:** `catalogsApi.getTeachers` existe; la UI sigue usando `mockTeachers` |
| F-05 | No hay `ResolucionesPage` ni ruta/menú | **Abierto** (S9-10) |
| F-06 | No hay `Modal`/`Combobox` reutilizable | **Parcial:** hay modal inline de estado, no reutilizable |
| F-07 | No hay `npm test`; solo Playwright | **Abierto:** decidir alias o usar `npm run test:e2e` |
| F-08 | Dos `ApiError` distintos | **Abierto** |
| F-09 | Develop llama a `/advisor`, `/jury`, `/defense`, inexistentes en `origin/main` | **Abierto y crítico** |
| F-10 | `updateStatus` usa número y `{status, observations}` en vez de `backendId` y `{statusId}` | **Abierto** (deuda S8) |
| F-11 | `save()` del provider envía payload distinto a `ExpedientRequest`; solo afecta DEMO | **Abierto** (deuda S8) |
| F-12 | Tipos `BackendExpedientSummary/Detail` de develop no coinciden exactamente con el back; `detail(id)` acepta string y cae a `/expedients/{number}` | **Abierto** |
| F-13 | `saveAcademic` para jurado solo sincroniza si hay exactamente 3 miembros | **Abierto** (se elimina al corregir F-09) |

---

## 7. Decisiones

### Resueltas

1. **Camino de escritura:** `PUT /expedients/{id}/academic` para asesor y jurado (atómico, conserva resolución↔asignación).
2. **ID:** usar `Dossier.backendId` para llamadas; mantener `Dossier.id` (número) para rutas y UI. No cambiar la ruta global a `:backendId`.
3. **Docentes:** `GET /catalogs/teachers`; filtro por nombre/documento en cliente; sin filtro por escuela.
4. **Roles de jurado:** mapear a `PRESIDENTE | SECRETARIO | VOCAL | ACCESITARIO` en **una sola capa**; etiquetas legibles en UI.
5. **Adjuntos:** solo `fileUrl` etiquetado “URL del documento”; no simular subida.
6. **Plan de tesis:** B-01 no tiene UI.
7. **Tipos de resolución:** lista propuesta solo como validación de UI; no bloquear valores existentes del back.
8. **Sorteo:** validar mínimo 1 docente en front (aunque el back acepte vacío).
9. **Asesor único:** se escribe 0/1 asesor vía `/academic`.

10. **Resolución de asesor/jurado:** OPCIONAL en S9-09. La UI ofrece un campo simple para seleccionar una resolución existente del detalle; no se crea resolución. La creación completa es S9-10.
11. **Reglas de jurado:** solo docente único y cargo único (máximo uno por cargo). La composición se muestra como información, no bloquea el guardado.
12. **Secciones S9-10:** placeholder neutro exacto `Sección aún no disponible`; sin datos mock. DEMO conserva sus paneles.
13. **Pruebas:** usar `npm run test:e2e`; no se agrega alias `npm test` ni se modifica `package.json`.
14. **Deuda S8:** `updateStatus` y `save()` no se corrigen en S9-09; quedan registrados en `docs/S9_PENDIENTES_BACK.md` para ticket aparte.

### Pendientes de confirmación

Ninguno para el alcance S9-09. Las dudas restantes de back/PO están en `docs/S9_PENDIENTES_BACK.md`.

---

## 8. Alcance mínimo de S9-09

> **Estado:** implementado. Commits `146a376`, `f35be23`, `47def66`, `54d09a0`, `55467bd`, `8f7e54b`, un fix de preservación de estado y `43c9a7a` (pruebas). El plan se conserva como registro del alcance acordado.

### Fixes de infraestructura (commits separados)

1. **`fix(S9-09): retirar llamadas académicas a endpoints inexistentes`**
   - Quitar de `DossierProvider.saveAcademic` el bloque que llama a `updateAdvisor`, `updateJury` y `updateDefense`.
   - Dejar `saveAcademic` como persistencia local para DEMO.
   - Eliminar de `services/api.ts` los métodos `updateAdvisor`, `updateJury`, `createDraw` y `updateDefense` si quedan sin uso.
   - No tocar `updateStatus` ni `save()` en este commit.

2. **`fix(S9-09): alinear contratos de detalle y escritura académica`**
   - Corregir `ExpedientSummary`/`ExpedientDetail` contra `ExpedientApiModels`.
   - Añadir `getExpedientDetail(id: number, signal?)` en `features/expedientes/api/expedients-service.ts`.
   - Añadir `AcademicRequest`, `AcademicResponse` y `replaceAcademic(id, body)` en `features/expedientes/api/academic-service.ts` + `api-types.ts`, usando `shared/api` (JWT ya funciona).
   - Añadir `getTeachers(signal?)` en `features/expedientes/api/catalogs-service.ts`.
   - No duplicar `ApiError`; usar `shared/api/http-client`.

### Features S9-09

3. **`feat(S9-09): cargar detalle real del expediente`**
   - Hook `useExpedientDetail(backendId)` con `AbortController`, `loading`, `error`, `reload`.
   - Para `record.backendId`, montar una vista de detalle del back.
   - Alcance mínimo: datos generales + sección “Asesor y jurado” conectada. Las demás secciones académicas muestran placeholder S9-10 (decisión pendiente).
   - DEMO sigue usando los paneles actuales sin cambios.

4. **`feat(S9-09): registrar asesor`**
   - Selector de docente real (`/catalogs/teachers`) con búsqueda en cliente.
   - Selección de resolución existente del `detail` (opcional según decisión) y fecha de designación.
   - Guardar con `PUT /academic` reenviando `resolutions`, `draws` y `defense` actuales.
   - Quitar asesor = `advisor: null`.
   - Estados: cargando, sin docentes, error de catálogo, error de guardado, éxito.

5. **`feat(S9-09): registrar jurado`**
   - Alta/edición/baja de miembros con rol mapeado a mayúsculas en una capa.
   - Validar en front: docente único, cargo único, mínimo 1 si se exige.
   - Resolución opcional por miembro.
   - Guardar con `PUT /academic` conservando el resto del estado.
   - Errores 400 de `validationErrors` mapeados a campo/resumen; 409/404 con mensaje del back.

6. **`feat(S9-09): gating y accesibilidad`**
   - Mostrar acciones solo si `user.role === 'ADMIN_GT'`; modo lectura en caso contrario.
   - Labels, foco en resumen de errores, navegación por teclado, `aria-busy`.
   - Sin modal nuevo si no es necesario; si se usa, foco inicial y Escape.

7. **`test(S9-09): cubrir asesor y jurado contra el contrato`**
   - Playwright con `addInitScript` (`unsa.e2e-backend=1`, `unsa.auth-token`).
   - Mock de `/expedients/search`, `/expedients/{id}/detail`, `/catalogs/teachers` y `PUT /academic`.
   - Verifica: guardado de asesor conservando resoluciones/sorteos/sustentación; validación de docente/cargo únicos y roles en mayúsculas; solo lectura sin `ADMIN_GT`; placeholders S9-10; error de detalle y reintento.
   - Resultado final: `npm run test:e2e` → 48 pruebas aprobadas; `npm run lint` y `npm run build` aprobados.

8. **`docs(S9-09): actualizar descubrimiento y pendientes`**
   - Reflejar contratos finales, decisiones cerradas y deuda S8 registrada.

### Fuera de alcance S9-09

- UI/página de resoluciones y su CRUD (S9-10).
- Sorteos y sustentación conectados (S9-10).
- Plan de tesis (B-01).
- Subida de archivos (B-02).
- Corrección de `updateStatus` y `save()` del provider (deuda S8; commit aparte si se autoriza).

---

## 9. Riesgo de conflicto con ramas existentes

| Rama | Riesgo | Detalle |
|---|---|---|
| `origin/feature/S8-08...` | **Nulo** | Ya es ancestro de develop. |
| `origin/feature/integracion-expedientes-backend` | **Nulo** | Ya es ancestro de develop. |
| `origin/feature/integracion-backend` | **Nulo** | Ya es ancestro de develop. |
| `origin/feature/expedientes` | **Medio/alto** | No mergeada. Toca `DossierDetailPage`, `DossiersPage`, `DossierProvider`, `services/api`, `shared/api`, `tests/expedientes-backend` y añade `BackendDossierDetail`/`BackendAcademicEditor`. Si S9-09 toca los mismos archivos, el merge futuro conflictúa. Mitigación: crear componentes/hooks/servicios nuevos y limitar los cambios existentes a un condicional en `DossierDetailPage` y al fix de `saveAcademic`. |
| Back `origin/feat/expedient-unified-api` | **Bajo** | Contiene `/advisor`, `/jury`, etc.; S9-09 usará `/academic`, que ya está en `main`. Si esa rama se mergea, no invalida el enfoque. |

---

## 10. Checklist de verificación manual

- [ ] Un expediente del back muestra su `backendId` y el detalle real (asesor, jurado, resoluciones, sorteos).
- [ ] Asignar asesor persiste y se ve tras recargar (`detail.advisor`).
- [ ] Agregar jurado con cada cargo persiste y muestra el rol con etiqueta legible.
- [ ] Duplicar docente o cargo devuelve error del back y se muestra claro.
- [ ] Quitar asesor/jurado persiste (`null` / lista).
- [ ] Guardar asesor o jurado **no borra** resoluciones, sorteos ni sustentación existentes.
- [ ] Usuario sin rol `ADMIN_GT` no ve acciones de edición.
- [ ] DEMO sigue funcionando sin llamadas al back.
- [ ] `npm run lint`, `npm run build` y `npm run test:e2e` en verde.
- [ ] `gestion_grados_back` sin cambios (`git status` limpio en ese repo).

---

## 11. Fuentes consultadas

**Front (`origin/develop` = `99affa7`)**
- `package.json`, `.env.example`, `playwright.config.ts`, `tsconfig.app.json`
- `src/app/App.tsx`, `src/app/navigation.ts`, `src/app/layout/*`
- `src/shared/api/{config,http-client}.ts`, `src/shared/ui/*`, `src/styles/index.css`
- `src/services/api.ts`, `src/services/googleAuth.ts`
- `src/features/auth/*`
- `src/features/expedientes/{DossierProvider,DossierDetailPage,DossierFormPage,DossierMockFormPage,backend-mapper,dossier-context,dossier-model,form-validation,types}.tsx?`
- `src/features/expedientes/api/*`, `src/features/expedientes/form/*`, `src/features/expedientes/hooks/use-catalogs.ts`
- `src/features/expedientes/academic/*`
- `src/features/docentes/*`, `src/features/dashboard/*`, `src/features/reportes/*`, `src/features/administracion/*`
- `tests/*.spec.ts`
- `src/features/README.md`, `src/shared/README.md`

**Ramas remotas del front**
- `origin/feature/integracion-backend`
- `origin/feature/integracion-expedientes-backend`
- `origin/feature/expedientes`
- `origin/feature/S8-08-registro-edicion-expedientes`

**Back (`origin/main` = `40326b1`, solo lectura)**
- `ExpedientController`, `ExpedientQueryService`, `ExpedientApiModels`, `AcademicRequest`, `ExpedientAcademicService`, `StatusUpdateRequest`
- `ExpedientAdvisor*`, `JuryMember*`, `JuryRole`, `JuryDraw*`, `JuryDrawMember*`, `Resolution*`
- `TeacherController`, `TeacherResponse`, `CatalogController`, `CatalogTeacherResponse`
- `SecurityConfig`, `WebConfig`, `GlobalExceptionHandler`
- `V1__initial_schema.sql`, `application.yaml`, `README.md`

## 12. S9-10 · Integración frontend (commits 4–8)

La página reutilizable de resoluciones también se integra al detalle del expediente
backend. Permite crear, editar y borrar registros; antes de borrar consulta el detalle y
bloquea la operación cuando hay vínculo con asesor, jurado o sorteo, o cuando no
se puede verificar.

Asesor y jurado muestran el vínculo de resolución actual y guardan la selección
mediante el agregado académico. Los sorteos backend permiten editar fecha,
resolución y docentes, agregar resultados y marcar eliminaciones explícitas.
Las pantallas DEMO mantienen su implementación local y no envían IDs DEMO.

`PUT /api/v1/expedients/{id}/academic` es un reemplazo total: listas omitidas
eliminan sus filas; `advisor` o `defense` nulos también eliminan. Por eso las
escrituras se componen desde el detalle cargado e incluyen resoluciones, asesor,
jurado, sorteos y sustentación actuales con sus IDs. El backend deja intacto
`fileUrl` para resoluciones conservadas. Si un sorteo o una sustentación heredada
carece de fecha, el guardado se bloquea antes de enviar PUT hasta completar el
dato. La fecha faltante de sustentación no tiene todavía un editor en esta entrega,
por lo que bloquea de forma segura cualquier reemplazo académico que la afecte.
El backend no expone control de versión; cambios concurrentes entre la
lectura y el reemplazo no se pueden prevenir atómicamente desde el front.

Las pruebas Playwright de `tests/s9-09-academic-backend.spec.ts` cubren el detalle,
alta de resolución, guardado de sorteos, permisos, errores HTTP/red, preservación
de IDs y `fileUrl`, y fechas heredadas faltantes. El contrato de sustentación se
lee y preserva en `PUT /academic`; su interfaz sigue pendiente.

Límites conocidos: no hay carga de archivos (solo `fileUrl`); la búsqueda de
resoluciones y catálogos sigue siendo en cliente; el backend no brinda paginación
ni control de concurrencia para el agregado académico.
