# Reparto de integración y preparación para QA

Fecha de revisión: 2 de noviembre de 2026.

Actualización: PR #7 y PR #8 ya fusionados en develop; la rama de Paulo incorpora
esa base, autenticación estricta, dashboard real y regresiones de integración.
El pedido backend se consolidó en `PARA_BACKEND_QA.md` y ya fue atendido en
main `11f1b03` en sus ajustes compatibles. OpenAPI de referencia 1.2.0.
Los apartados siguientes conservan el reparto y el diagnóstico histórico del
29–31/10; revisar `S9_PENDIENTES_BACK.md` para el estado actualizado. En particular,
main conserva las rutas de Expedientes por ID con graduateId y /complete separado;
las observaciones sobre rutas por código correspondían a otra rama del backend.

La propuesta reparte seis frentes entre Paulo, Yamil y Joseph: dos por persona.
Cuatro son módulos de negocio (Expedientes, Docentes, Reportes y Administración)
y dos son componentes transversales necesarios para QA (Autenticación e Inicio).
No son seis módulos que deban desarrollarse desde cero: hay interfaces, APIs y
trabajo en ramas pendientes de integración.

## Base revisada y trabajo existente

- Frontend: origin/develop contiene los merges #7 (e4cf7a9) y #8 (50b44e9).
  El trabajo local anterior en feature/s9-gestion-docente-expediente se preservó
  sin resetearlo; la integración vigente se realizó en feature/qa-autenticacion-inicio.
- La rama remota feature/S9-10-gestion-resoluciones contiene como ancestro la rama
  feature/S9-09-registro-asesor-jurados. Ambas ya están integradas en develop.
- S9-10 añade una pantalla independiente de Resoluciones. Para este reparto,
  Joseph la asume dentro del frente Expedientes y proceso académico. No se le
  asigna a otra persona como un trabajo duplicado.
- El backend revisado está en feat/expedient-unified-api. La existencia de una
  ruta en este código no acredita que esa misma versión esté desplegada en QA.
- Las 46 pruebas generales y la prueba integral autenticada informadas en
  S9_VALIDACION.md corresponden a la validación anterior, del 24 de octubre.
  No certifican las ramas remotas nuevas ni un despliegue de QA del 29 de octubre.

## Responsables propuestos

| Responsable | Frente 1 | Frente 2 | Dependencia principal |
| --- | --- | --- | --- |
| Paulo | Autenticación y sesión | Inicio y panel de control | Coordinar sesión, ambiente QA y contratos compartidos. |
| Joseph | Expedientes y proceso académico, incluida Resoluciones | Docentes e historial | Aprovechar y reconciliar S9-09, S9-10 y la integración S9 local. |
| Yamil | Reportes y exportación | Administración, carga histórica y accesos | Reutilizar datos de expedientes y el contrato de sesión. |

Paulo mantiene además la coordinación del equipo, revisión de PR y seguimiento
de QA. Cada responsable frontend coordina los contratos de sus dos frentes con
el responsable equivalente de backend; no modifica el repositorio backend.

## Paulo Autenticación y sesión

Referencia funcional: RF-GT-20.

Estado actual en la rama de Paulo: Google Identity Services y GET /auth/me
reutilizados; eliminado el permiso por defecto. Las acciones de frontend de
este apartado están implementadas y probadas. Queda validar backend/entorno QA.

Frontend:

- Crear la sesión real solo después de que /auth/me confirme al usuario activo
  autorizado. Diferenciar acceso denegado, sesión vencida y fallo de conexión.
- Eliminar el rol administrativo por defecto como sustituto de una respuesta
  de autorización. Revalidar al recuperar una sesión y reaccionar ante 401/403.
- Separar explícitamente demostración y sesión real; el entorno QA debe iniciar
  en el modo real y no sustituir un error del servidor por datos ficticios.
- Centralizar la URL del backend y el tratamiento de token/errores. Hoy coexisten
  VITE_API_URL y VITE_API_BASE_URL, y dos clientes HTTP.
- Preparar pruebas automáticas sin guardar cookies de Google en el repositorio.

Backend ya disponible: GET /api/v1/auth/me y validación del usuario registrado
activo asociado al JWT. El rol operativo implementado es ADMIN_GT.

Solicitud a backend: publicar y verificar 401 para token ausente/inválido/vencido
y 403 para usuario no autorizado o inactivo, con errores JSON estables. Probar
la misma política en todas las rutas de negocio del ambiente QA; los perfiles
dev/test permiten acceso anónimo a varias rutas y no equivalen al perfil de QA.
Confirmar la restricción institucional de correo y la configuración de issuer,
audience y CORS del ambiente desplegado. No crear roles adicionales sin necesidad
aprobada: el documento establece un único actor administrativo autorizado.

Aceptación: administrativo autorizado entra; cuenta no registrada/inactiva y token
vencido no acceden. Cerrar sesión y volver atrás no recupera acceso. Un error de
/auth/me no abre la aplicación como administrativo.

## Paulo Inicio y panel de control

Es una vista resumen que utiliza datos de los requerimientos de expedientes,
estados y sustentaciones; no constituye un requerimiento nuevo independiente.

Estado actual en la rama de Paulo: el panel real consume GET /dashboard y
catálogos con carga/error/reintento y filtros. La demostración se limita al
desarrollo. Las reglas de negocio aún requieren ratificación y comparación SQL/API.

Frontend:

- Consumir GET /api/v1/dashboard?year=&schoolId= y catálogos reales.
- Mostrar totales, distribución por estado, sustentaciones próximas y expedientes
  recientes. Aplicar los filtros al mismo conjunto que se muestra.
- Sustituir la fecha fija y los textos de demostración en sesión real. Incluir
  carga, vacío, error y reintento; los enlaces deben abrir el expediente real.
- Actualizar los indicadores tras cambios relevantes o al regresar al panel.

Backend ya disponible: respuesta con total, active, observed, defended,
statusDistribution, upcomingDefenses y recentExpedients.

Solicitud a backend/PO: acordar la definición de activo. Hoy el front cuenta
Registrado, En trámite y Observado, mientras el backend cuenta todo lo que no sea
Completado. Unificar el criterio y la fecha de corte/zona horaria, ordenar los
recientes por actualización descendente y documentar el tratamiento de nulos.

Aceptación: un conjunto conocido de expedientes produce los mismos totales en
BD/API/panel; filtros, fechas próximas y enlaces son correctos; una actualización
del trámite se refleja al volver al panel.

## Joseph Expedientes proceso académico y resoluciones

Referencias: RF-GT-01 a RF-GT-11 y RF-GT-21.

Estado observado: integración parcial y tres fuentes de trabajo S9 que se solapan.
La creación/edición de datos generales todavía utiliza payloads heredados en
servicios cuya ruta principal cambió a un contrato anidado.

Frontend:

- Comparar el trabajo local S9 con S9-10 y conservar una implementación única de
  asesor/jurado/resoluciones, reutilizando lo ya desarrollado y sus pruebas.
- Alinear creación y edición con el contrato vigente. No enviar graduateId del
  contrato heredado al POST principal que espera graduate anidado. Usar de forma
  consistente la API por código o /complete por ID, preferentemente transaccional.
- Registrar/editar graduando, escuela/programa, modalidad, trabajo de investigación
  y estado mediante catálogos y referencias reales. Conservar nombres, código,
  documento y datos opcionales según el contrato, sin inventar IDs de catálogo.
- Cargar detalle por ID/código y soportar búsquedas/filtros/paginación reales.
  El estado actualizado solo debe mostrarse como guardado tras la respuesta API.
- Integrar asesor, Presidente, Secretario, Vocal y Accesitario con sus resoluciones;
  resultados de sorteos externos y fecha/resultado de sustentación.
- PUT /expedients/{id}/academic es reemplazo completo: conservar las secciones no
  editadas, IDs y enlaces digitales. Manejar reasignación de docentes sin romper
  las restricciones de unicidad. No implementar un sorteo automático.
- Unificar la pantalla independiente de Resoluciones y su vista dentro del
  expediente: ambas deben consultar/editar el mismo registro.
- Mostrar documentos digitales existentes y conectar la carga cuando backend
  publique el contrato acordado. Evitar presentar nombre/tamaño como archivo guardado.

Backend ya disponible bajo /api/v1:

- GET/POST /expedients, GET/PUT /expedients/{number}; búsqueda y detalle por ID.
- POST /expedients/complete, PUT /expedients/{id}/complete.
- PUT /expedients/{id}/academic; rutas de estado y procesos por código.
- Catálogos; CRUD /resolutions; datos de graduando e investigación.

Solicitudes a backend:

1. F-GT-09.2: confirmar si la referencia fileUrl satisface el requerimiento o se
   requiere adjunto administrado. La propuesta vigente PUT/GET
   /resolutions/{id}/document está en PARA_BACKEND_QA.md; aún no es API implementada.
2. Documentar un contrato principal de creación/edición, identificadores usados
   por cada ruta y ejemplos 201/200/400/404/409. Mantener la actualización atómica
   de graduando, expediente e investigación y la auditoría desde el usuario autenticado.
3. Alinear las reglas de /jury y /academic: la primera exige tres titulares y la
   segunda admite accesitario y designaciones parciales. Utilizar la segunda
   mientras represente el proceso acordado.
4. Probar cambios de cargos/docentes, referencias de resoluciones ajenas al expediente,
   duplicados y preservación de fileUrl. Si hace falta edición concurrente segura,
   acordar control de versión en backend; una consulta previa no es un bloqueo atómico.

Aceptación: alta y edición completas con datos válidos e inválidos; duplicados y
conflictos claros; cuatro cargos y correcciones persistentes; otra sesión recupera
los cambios; guardar una sección conserva las demás; PDF recuperable cuando se
implemente su almacenamiento; fecha y responsable correctos.

## Joseph Docentes e historial

Referencia principal: RF-GT-12. RF-GT-06/07 aportan las participaciones.

Estado observado: TeachersPage y TeacherDetailPage aún usan mockTeachers e historial
calculado desde los expedientes de la pestaña. La API de catálogo e historial ya existe.

Frontend:

- Consumir GET /catalogs/teachers o /teachers y GET /teachers/{id}/history.
- Buscar por los datos realmente disponibles y usar el ID numérico del docente.
- Mostrar asesorías, jurados y cargo, expediente, graduando, trabajo, resolución
  con fecha y estado. Enlazar al expediente y a sus resoluciones reales.
- Aplicar filtros de participación y año de resolución; paginar en cliente solo
  si se recibe el conjunto completo, o utilizar el contrato paginado acordado.
- Incluir carga, vacío, error/reintento y docente inexistente. No depender de que
  el usuario haya abierto antes cada expediente para completar el historial.

Backend ya disponible: catálogo con id/fullName/email/documentNumber e historial
con expediente, graduando, trabajo, escuela del expediente, participación,
resolución y estado.

Solicitudes a backend/PO:

- El docente no tiene escuela propia en el modelo actual. Retirar/adaptar el filtro
  de escuela del docente o definir esa relación si el cliente la necesita. No usar
  la escuela del graduando como si fuera del docente.
- Confirmar si historial significa participaciones actualmente registradas o todas
  las designaciones pasadas. La API actual devuelve las participaciones existentes;
  si se exige conservar sustituciones, hace falta historial persistente de cambios.
- Acordar filtros/paginación de servidor según volumen; no son un bloqueo por sí
  solos si el conjunto completo permite cumplir la consulta requerida.

Aceptación: asignar/reasignar un docente en Expedientes se refleja en su consulta
según la semántica acordada; cargos y resoluciones coinciden; filtros no alteran
los totales sin indicarlo; los enlaces funcionan en una sesión nueva.

## Yamil Reportes y exportación

Referencias: RF-GT-13 a RF-GT-17.

Estado observado: los reportes se calculan en el navegador desde records,
mockTeachers y una fecha mock. Existen cuatro rutas de reporte en backend.

Frontend:

- Conectar /reports/statistics, /reports/teachers, /reports/draws y
  /reports/defended-works. Usar catálogos reales en filtros.
- Mostrar estadísticas de acreditación, participación docente, resultados de
  sorteos externos y trabajos sustentados agrupados por escuela/año.
- Año significa ingreso para estadísticas de expedientes, resolución para
  participaciones, fecha del sorteo para sorteos y sustentación para trabajos.
  Validar con PO el año aplicable a graduados para no confundir ingreso y egreso.
- Reutilizar la exportación Excel existente con los datos reales consultados.
  Incluir filtros y todas las filas del resultado, no solo la página visible.
- Resolver carga, vacío, error, reintento y descarga; retirar nombres de archivo
  y leyendas mock en sesión real.

Backend ya disponible: ReportResponse { title, columns, rows } y filtros de año,
escuela/modalidad en algunos reportes. /reports/teachers solo recibe teacherId.

Solicitudes a backend:

1. Completar o acordar filtrado por año de resolución para /reports/teachers
   (F-GT-13.2). Si se filtra en cliente, devolver el conjunto completo con fecha
   y semántica inequívocas; proponer year/schoolId como parámetros de servidor.
2. Incluir teacherId/teacherName cuando se reporten todos los docentes: la respuesta
   actual de participaciones no identifica al docente de cada fila.
3. Entregar totales coherentes o el conjunto completo necesario para calcularlos.
   RF-GT-15 requiere graduados, expedientes ingresados, sustentados y distribución,
   no únicamente una tabla de expedientes sin definición de esos indicadores.
4. Asegurar que trabajos sustentados respete el corte actual, no incluya pendientes
   y no cuente una fecha futura como una sustentación realizada.
5. Si se pagina en servidor, publicar cómo recuperar el conjunto exportable. No es
   obligatorio generar el Excel en backend: el frontend ya tiene esa capacidad.

Aceptación: filtros reproducibles; conteos contrastados con datos de prueba;
docente/cargo/resolución identificables; Excel con todos los resultados y mismos
filtros; pendientes/futuros no aparecen como trabajos ya sustentados.

## Yamil Administración carga histórica y accesos

Referencias: RF-GT-18, RF-GT-20 y RF-GT-21.

Estado observado: ImportPanel confirma una carga local; AccessPanel almacena una
lista simulada en sessionStorage. Las APIs de ambos procesos ya existen.

Frontend:

- Enviar XLSX a POST /data-imports/preview (multipart, campo file), mostrar importId,
  conteos y errores por fila; confirmar con POST /data-imports/{id}/confirm.
- Consultar lotes con GET /data-imports y refrescar expedientes después de confirmar.
- Ajustar la plantilla al contrato real: el backend exige numero_expediente,
  fecha_inicio, nombres, apellidos y titulo_trabajo. La plantilla mock actual utiliza
  otras columnas y nombres completos en una sola celda.
- Separar VALID, OBSERVED y REJECTED tal como responde el servidor: hoy solo las
  filas VALID se preparan para importar, mientras la UI mock dice que las
  observaciones no bloquean. Unificar la explicación y la regla con PO/backend.
- Consumir GET/POST /accesses y PATCH /accesses/{id}/active. Registrar email,
  fullName, role ADMIN_GT y active; googleSubject es opcional según el contrato.
- Coordinar con Paulo la sesión: un acceso desactivado debe perder autorización.
  No crear múltiples roles ni presentar una activación local como cambio efectivo.

Backend ya disponible: previsualización, confirmación transaccional, lote/usuario/
fecha/conteos; listado y registro de accesos; cambio de estado activo.

Solicitudes a backend/PO:

- Publicar plantilla y campos soportados, fechas, límites de archivo/filas y regla
  única para observados/rechazados. Confirmar qué ocurre con filas válidas de lotes mixtos.
- Acreditar rechazo de confirmación repetida y duplicados surgidos entre preview y
  confirmación; ningún expediente se crea antes de confirmar y no hay éxito parcial
  oculto. Confirmar el mismo usuario autorizado que generó la previsualización.
- Mantener identificación de lote, usuario y fecha en consultas; si la UI necesita
  nombre del responsable, devolverlo o acordar cómo resolver importedById.
- Aplicar autorización de acceso, normalizar correo y rechazar duplicados; probar
  el efecto real de active=false. Acordar protección de la última cuenta operativa
  si el cliente necesita esa regla, sin imponerla como requerimiento existente.

Aceptación: XLSX válido/dañado/duplicado/mixto con mensajes por fila; cancelación
sin importación; confirmación única persistente; lote recuperable en otra sesión;
alta/desactivación de administrativo visibles en servidor y en el acceso real.

## Orden de integración y preparación del ambiente

1. Paulo acuerda con ambos equipos el contrato y las versiones de frontend/backend
   que se desplegarán. Joseph consolida el trabajo de S9 antes de iniciar otra
   implementación del mismo proceso académico.
2. Cada responsable trabaja desde develop actualizado en ramas feature. Los PR
   tienen como destino develop. main no participa todavía en esta etapa.
3. Frontend y backend publican un ambiente QA compartido con base de datos de
   prueba. Configurar URL HTTPS del backend, CORS para el origen real del frontend
   y orígenes autorizados de Google. Hasta unificar los clientes HTTP, configurar
   VITE_API_URL y VITE_API_BASE_URL con la misma API; evitar localhost en el build.
4. Comprobar recarga de rutas SPA, sesión, catálogos y un flujo persistente antes
   de iniciar la ronda de pruebas funcionales completa.
5. Joseph y Yamil avanzan sobre APIs existentes y pasan tickets concretos al backend
   para lo confirmado como faltante. Que exista una pantalla mock no significa
   que su API falte por completo.

## Entrega común de cada frente a QA

- Lint/compilación y pruebas existentes aprobados después de integrar ramas.
- Pruebas de contrato y de flujo real autenticado con datos de prueba; persistencia
  verificada desde otra sesión, sin depender de sessionStorage de demostración.
- Casos positivos, obligatorios/formato inválido, duplicados, cero resultados,
  sin permisos, sesión vencida, error de servidor y reintento según el proceso.
- Revisión de escritorio/móvil, teclado y estados de carga/guardado.
- Evidencia con versión/commit de ambos lados, ambiente, pasos, esperado/obtenido,
  severidad, responsable y enlace al ticket cuando exista un defecto.
- Paulo consolida la regresión y coordina el pase a QA sobre develop. La fusión a
  main requiere un paso posterior y no forma parte de este reparto.

La aprobación de plan de tesis, la vigencia de 18 meses y las alertas de revisión
de 15 días figuran como pendientes de formalización en el documento de requisitos.
No se incorporan como bloqueos obligatorios de esta entrega sin decisión expresa
del PO. Del mismo modo, catálogos cerrados de tipos, nuevos roles, paginación por
volumen e historial inmutable son acuerdos por confirmar cuando no están definidos.

## Prioridades para transmitir al backend

| Prioridad | Solicitud | Responsable frontend que coordina |
| --- | --- | --- |
| P0 | Autorización y sesión consistentes en ambiente QA; errores 401/403 y CORS/OAuth correctos | Paulo |
| P0 | Contrato de alta/edición de expediente acordado y flujo académico sin pérdida de datos | Joseph |
| P0 para cerrar F-GT-09.2 | Almacenamiento y recuperación de documento digital | Joseph |
| P1 | Criterio común de indicadores y fecha de corte del panel | Paulo |
| P1 | Filtros e identificación de docente en reportes y conteos verificables | Yamil |
| P1 | Plantilla real, semántica de filas observadas y confirmación de importación | Yamil |
| P1 | Semántica del historial docente y datos disponibles para filtros | Joseph |
| P1 | Activación/desactivación de accesos aplicada a la autorización | Yamil con Paulo |

Estas prioridades organizan los tickets; no significan que todos esos endpoints
deban implementarse desde cero. Las propuestas de rutas nuevas se deben acordar
con backend antes de convertirlas en un contrato consumido por frontend.

