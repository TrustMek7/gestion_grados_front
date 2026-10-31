# S9 · Pendientes del back / PO

> Regla: no se inventan endpoints ni campos. Cada punto queda bloqueado hasta confirmación.
> Referencia completa: `docs/S9_DESCUBRIMIENTO.md` §6.
> `gestion_grados_back` no se modifica desde este repo.

## Bloqueantes para S9-09 / S9-10

| ID | Pendiente | Qué se necesita | Estado |
|---|---|---|---|
| B-01 | Aprobación de plan de tesis (RF-GT-P03) | Confirmar si es requerimiento independiente y, si aplica, campo/estado/recurso en el back | **Bloqueado** (no existe en el back) |
| B-02 | Adjunto digital de resolución (F-GT-09.2) | Endpoint de subida/descarga (multipart) o confirmación de que solo se usará `fileUrl` | **Bloqueado** (solo `fileUrl` texto) |
| B-05 | Tipos de resolución | Catálogo oficial o confirmación de lista cerrada propuesta: `Asesor, Jurado, Sorteo, Sustentación, Título, Otro` | **Pendiente PO** (back usa texto libre) |
| B-04 | Búsqueda de resoluciones por número (CA-09-02) | Endpoint `GET /resolutions?search=` o paginado; hoy solo se puede filtrar en cliente o buscar expedientes con `/expedients/search` | **Pendiente** |
| B-03 | Paginación/filtros | Paginar `/resolutions`, `/teachers`, `/jury-members` si el volumen lo exige | **Pendiente** (hoy arrays completos) |
| B-07 | Autorización por rol | Confirmar que `ADMIN_GT` es el único rol y que el gating de UI es suficiente | **Pendiente** |
| B-09 | Auditoría por cambio (RF-GT-21.6) | Historial de cambios por entidad o confirmación de que basta `updatedAt/updatedByName` del expediente | **Pendiente** |

## Aclaraciones necesarias (no bloquean el inicio)

1. **Asesores múltiples:** `/expedient-advisors` no tiene unicidad por expediente; el `detail` solo devuelve el más reciente. Se asumirá **un asesor** y se escribirá vía `PUT /expedients/{id}/academic`. Confirmar.
2. **Reglas de jurado:** el back solo impone docente único y cargo único (máx. 1 por cargo). No exige presidente ni 3 titulares + 1 accesitario. Confirmar que no se requieren reglas adicionales.
3. **Sorteo sin docentes:** la validación del back acepta `teacherIds: []`. Se validará en front al menos 1 docente (más estricto). Confirmar.
4. **Intercambio de docentes entre jurados conservados:** puede fallar por la UNIQUE inmediata (README del back). Si se requiere edición avanzada, pedir reasignación escalonada.
5. **Unicidad de número de resolución:** el back la valida en servicio, no con índice case-insensitive; puede fallar bajo concurrencia. Aceptable para S9.
6. **Roles de jurado:** el enum real es `PRESIDENTE | SECRETARIO | VOCAL | ACCESITARIO` (mayúsculas). El front actual usa Title Case; se mapeará, no se cambiará el back.
7. **Docentes sin escuela:** `teachers` no guarda escuela. El selector no podrá filtrar por escuela. Confirmar que basta nombre/documento.

## Decisiones internas del front que dependen de lo anterior

- Si B-01 no se confirma, **no se crea UI de aprobación de plan**.
- Si B-02 no se confirma, el campo de archivo se limita a `fileUrl` (enlace) y se etiqueta como "URL del documento".
- Si B-05 no se confirma, se usará la lista propuesta solo como validación de UI, sin bloquear valores existentes del back.

## Deuda S8 en front (fuera de S9-09)

> No se corrigió en S9-09 para no mezclar el alcance de asesor/jurado. Debe abrirse un ticket aparte.

| ID | Ubicación | Problema actual | Contrato real del back | Impacto | Acción sugerida |
|---|---|---|---|---|---|
| D-S8-01 | `DossierProvider.updateStatus` y modal de `DossierDetailPage` | Envía `Dossier.id` (número) a `PATCH /expedients/{number}/status` con `{ status, observations }`. | `PATCH /expedients/{numericId}/status` con `StatusUpdateRequest = { statusId: number }`. | En expedientes del back el estado puede verse actualizado en la sesión local aunque el servidor rechace la petición. | Usar `record.backendId`; mapear el estado de UI a `statusId`; no persistir localmente si falla la sincronización. |
| D-S8-02 | `DossierProvider.save` | Envía `degree`, `observations`, `graduate` anidado y `research`; no envía `graduateId`, `createdById` ni `updatedById`. | `ExpedientRequest = { number, startDate, graduateId, modalityId, statusId, createdById, updatedById }`. | Solo afecta al formulario DEMO; en navegador real intenta llamar al back y falla en silencio. | Alinear payload y manejo de errores, o desactivar la sincronización del flujo DEMO. |

`saveAcademic` ya no llama a `/advisor`, `/jury` ni `/defense` (commit `fix(S9-09)`); en S9-09 queda como persistencia local exclusiva de DEMO. Los expedientes del back usan `PUT /expedients/{backendId}/academic`.

## Seguimiento

- [ ] Respuesta del PO sobre B-01 y B-05.
- [ ] Respuesta del back sobre B-02 y B-04.
- [ ] Confirmación de B-07 (roles) y B-09 (auditoría).
- [ ] Abrir ticket para D-S8-01 y D-S8-02.
- [ ] Actualizar este archivo al cerrar cada punto.
