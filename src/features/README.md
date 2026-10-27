# Módulos funcionales

Cada módulo incorporará sus páginas, componentes, tipos y servicios específicos:
autenticación, inicio, expedientes, docentes, reportes y administración.

`auth/` contiene la pantalla y el contexto de sesión. El flujo demo conserva sus
escenarios de prueba; en navegador real se puede obtener un JWT con Google Identity
Services y consultar `/auth/me`.

`dashboard/` contiene el panel de inicio y la base ficticia inicial. Sus métricas
siguen siendo demo incluso cuando el listado de expedientes consulta el servidor.
`expedientes/` contiene listado, formularios, detalle, validaciones y proveedores
para ambos orígenes: la colección demo en `sessionStorage` y los resúmenes cargados
de `GET /expedients/search`. El detalle conectado consulta `/detail` por ID numérico.
El CRUD básico consulta catálogos, graduandos, expedientes y trabajos.

`expedientes/academic/` agrupa asesor, jurado, resoluciones, resultados de sorteos
externos y sustentación. Para expedientes del servidor, sus cambios se envían como
reemplazo total a la API; para expedientes demo, se guardan en la colección local.
Los archivos de resolución existentes se conservan, pero no se cargan desde el front.
`docentes/` aporta el catálogo ficticio compartido, su consulta y el historial
derivado de las designaciones de cada expediente (RF-GT-12). Incluye filtros por
participación y año de resolución y enlaces a expedientes y resoluciones.

Alcance: RF-GT-01 a RF-GT-21. Las funciones de negocio se incorporarán por entrega.

`reportes/` implementa consultas demo de participaciones, sorteos, estadísticas
y trabajos sustentados, además de exportación Excel local con filtros y criterios.
Comparte la colección demo de expedientes y la lógica de participación docente.

`administracion/` contiene carga histórica de datos básicos desde una plantilla
Excel mock, previsualización, observaciones y consulta de lotes confirmados.
La incorporación se realiza en una sola actualización del contexto de expedientes,
con metadatos del lote persistidos junto a los registros. También incluye un
catálogo independiente de accesos simulados, sin conexión a la autenticación real.
