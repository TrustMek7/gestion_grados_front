# S9 · Pendientes backend / PO actualizados al 31/10/2026

La entrega vigente es [PARA_BACKEND_QA.md](PARA_BACKEND_QA.md), junto con
[CONTRATO_AUTH_DASHBOARD.openapi.json](CONTRATO_AUTH_DASHBOARD.openapi.json).
Sustituye el diagnóstico previo a la integración de los PR #7 y #8.
No se modificó el repositorio backend.

| Tema | Estado verificado / acción |
| --- | --- |
| Asesor, jurado, resoluciones y sorteos | APIs existentes; frontend integrado. No solicitar desarrollo desde cero. |
| Autorización | Validar política de QA en todas las rutas; completar rol/dominio. Dev/test permisivo no acredita protección. |
| Documento digital | fileUrl existe; confirmar suficiencia con PO o acordar el contrato de adjunto del documento de entrega. |
| Metadatos de actualización | /academic actualiza padre/usuario; CRUD de resoluciones requiere hacerlo también. F-GT-21.6 no exige por sí solo una tabla de historial completo. |
| Concurrencia | Frontend conserva detalle reciente y bloquea borradores obsoletos; proponer ETag/If-Match para protección atómica entre usuarios. |
| Intercambio de jurados | Frontend recrea asignaciones modificadas para evitar UNIQUE inmediata. Mejora backend de IDs conservados es independiente. |
| Búsqueda por resolución | Implementada en cliente sobre lista completa. Paginación/filtros servidor dependen del volumen. |
| Tipo de resolución | Texto libre compatible; no hay lista cerrada aprobada. |
| Escuela del docente | No existe relación propia; no inventarla ni reutilizar la del graduando. |
| RF-GT-P01/P02/P03 | Pendientes de formalización en v3.1; no bloqueantes de línea base sin decisión PO. |
| Sustentación | API/datos existen; editor frontend pendiente del frente de Joseph. |
| Alta/edición general | Deuda frontend de adaptación al contrato unificado; no pedir revertir DTO backend. |

Ver la entrega para cuerpos JSON exactos, errores, pruebas requeridas y separación
entre contratos actuales y propuestas aún sin consumo frontend.
