# S9 · Estado backend / PO actualizado al 02/11/2026

El pedido se consolidó en un solo [PARA_BACKEND_QA.md](PARA_BACKEND_QA.md).
Backend main `11f1b03` incorpora sus correcciones compatibles. Los adjuntos y
ETag siguen pendientes como ampliaciones coordinadas; no son funciones nuevas del cliente.
No se modificó el repositorio backend.

| Tema | Estado verificado / acción |
| --- | --- |
| Asesor, jurado, resoluciones y sorteos | APIs existentes; frontend integrado. No solicitar desarrollo desde cero. |
| Autorización | Implementada para todas las rutas/perfiles con comprobación de rol, dominio, registro y actividad. Audience configurada en prod; validar siempre el perfil del despliegue. |
| Documento digital | fileUrl existe; confirmar suficiencia con PO o acordar el contrato de adjunto del documento de entrega. |
| Metadatos de actualización | /academic y CRUD de resoluciones actualizan padre/usuario en la misma transacción. |
| Concurrencia | Frontend conserva detalle reciente y bloquea borradores obsoletos; proponer ETag/If-Match para protección atómica entre usuarios. |
| Intercambio de jurados | Frontend recrea asignaciones modificadas para evitar UNIQUE inmediata. Mejora backend de IDs conservados es independiente. |
| Búsqueda por resolución | Implementada en cliente sobre lista completa. Paginación/filtros servidor dependen del volumen. |
| Tipo de resolución | Texto libre compatible; no hay lista cerrada aprobada. |
| Escuela del docente | No existe relación propia; no inventarla ni reutilizar la del graduando. |
| RF-GT-P01/P02/P03 | Pendientes de formalización en v3.1; no bloqueantes de línea base sin decisión PO. |
| Sustentación | API/datos existen; editor frontend pendiente del frente de Joseph. |
| Alta/edición general | Main actual conserva DTO con graduateId en POST/PUT por ID y ofrece /complete por separado. No aplicar a main el diagnóstico anterior de otra rama sobre rutas por código. |

Ver la entrega para cuerpos JSON exactos, errores, pruebas requeridas y separación
entre contratos actuales y propuestas aún sin consumo frontend.
