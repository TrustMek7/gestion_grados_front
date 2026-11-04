# Módulos funcionales

Cada módulo incorporará sus páginas, componentes, tipos y servicios específicos:
autenticación, inicio, expedientes, docentes, reportes y administración.

`auth/` valida la sesión real mediante Google y GET /auth/me. Revalida al recargar
y recuperar foco, maneja 401/403 y vencimiento, y limita la demostración al desarrollo.
`dashboard/` consume GET /dashboard en sesión real y mantiene el escenario aislado
de demostración para las pruebas existentes. Contrato e instrucciones en
`docs/API_Y_PRUEBAS_PAULO.md`.

`dashboard/` contiene el panel de inicio, la base ficticia inicial y sus componentes.
`expedientes/` contiene listado, formulario, detalle, validaciones y contexto mock.
Las vistas de demostración consumen la colección local de `DossierProvider`;
las vistas reales utilizan sus servicios HTTP.

`expedientes/academic/` separa la experiencia DEMO de las secciones del detalle
backend. Para `backendId`, asesor, jurado y sorteos usan `shared/api` y el contrato
de reemplazo total `PUT /academic`; los componentes reconstruyen el agregado desde
`ExpedientDetail` y preservan los IDs existentes. Fechas heredadas ausentes
bloquean el reemplazo hasta completarlas. La sustentación backend continúa pendiente.

`resoluciones/` provee el CRUD compartido por la página de resoluciones y el detalle
backend. El borrado verifica asesor, jurado y sorteos; cualquier error de
verificación impide ejecutar DELETE. En DEMO las referencias PDF guardan solo
nombre y tamaño; no se conserva contenido.
`docentes/` aporta el catálogo ficticio compartido, su consulta y el historial
derivado de las designaciones de cada expediente (RF-GT-12). Incluye filtros por
participación y año de resolución y enlaces a expedientes y resoluciones.

Alcance: RF-GT-01 a RF-GT-21. Las funciones de negocio se incorporarán por entrega.

`reportes/` implementa consultas mock de participaciones, sorteos, estadísticas
y trabajos sustentados, además de exportación Excel local con filtros y criterios.
Comparte la colección de expedientes y la lógica de participación docente.

`administracion/` usa `ServerImportPanel` y `ServerAccessPanel` en sesión real.
Sus servicios validan las respuestas de /data-imports y /accesses. La plantilla
coincide con backend; solo VALID es importable y confirmar requiere una acción
explícita. Una respuesta perdida se resuelve consultando el lote, sin repetir
automáticamente el POST. El historial y los accesos se recuperan del servidor.
ImportPanel y AccessPanel conservan la demostración para las pruebas aisladas.
El contrato y los errores backend comprobados están en docs/ADMINISTRACION_PARA_BACKEND.md.
