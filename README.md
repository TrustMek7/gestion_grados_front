# Gestión de Grados y Títulos — UNSA

Frontend administrativo de la **Universidad Nacional de San Agustín**.

## Estado

Entrega 9: administración y carga histórica, reportes Excel, docentes, expedientes y acceso simulado
sobre React + Vite + TypeScript + Tailwind CSS. Menú lateral fijo desde 1280 px y
panel modal en pantallas pequeñas, con cierre por Escape, fondo o selección.

Rutas: `/login`, `/inicio`, `/expedientes`, `/docentes`, `/reportes` y `/administracion`.
El inicio muestra indicadores, estados, próximas sustentaciones y expedientes
recientes. Expedientes permite registrar, consultar y editar datos básicos.
Docentes y reportes conservan pantallas de demostración. Administración consume
las APIs de carga histórica y accesos en sesión real.
Todo el acceso es mock: no hay SDK de Google, peticiones
de autenticación, tokens, contratos de API ni conexión al backend.
Las referencias originales se conservan en `mockups/`.

## Requisitos y ejecución

La carga de PDF de resoluciones queda desactivada por defecto. Para habilitar el
control experimental en desarrollo, define `VITE_FEATURE_RESOLUTION_PDF=true` en
tu entorno local. Requiere el endpoint backend pendiente N1; sin ese endpoint la
resolución se guarda, pero la subida informa el error y no afirma éxito.

Node.js 22.13 o superior de la rama 22, o Node.js 24 o superior, y npm.

Desde `gestion_grados_front`:

```sh
npm ci
npm run dev
```

Abrir la URL indicada por Vite, normalmente http://localhost:5173.
En PowerShell, si se bloquea `npm.ps1`, usar `npm.cmd` en lugar de `npm`,
sin cambiar la política de ejecución del equipo.

## Acceso de demostración

El proyecto abre la pantalla de acceso. **Continuar con Google** simula un acceso
autorizado después de una breve espera, sin abrir Google ni pedir credenciales.
En **Escenarios de demostración** se puede elegir acceso denegado, error de
autenticación o sesión vencida, y luego volver al escenario autorizado.

La sesión mock se conserva al recargar, en `sessionStorage`, durante 30 minutos.
Se guarda únicamente su fecha de vencimiento, sin datos personales ni tokens.
Cerrar sesión elimina ese estado y devuelve al login; las rutas internas redirigen
al login cuando no hay sesión mock. El acceso devuelve al módulo solicitado.
Este comportamiento es una simulación de interfaz, no un control de seguridad real.
El botón de salida y la etiqueta **Demo** están disponibles también en móvil.

## Panel de inicio (mock)

`src/features/dashboard/dashboard.mock.ts` contiene la base de 12 expedientes ficticios con
un corte fijo al 28 de septiembre de 2026. Los indicadores, distribución por estado,
agenda y tabla usan esa misma fuente y responden a los filtros de año de ingreso
y escuela. La selección inicial corresponde a los 10 expedientes ingresados en 2026.

- Activos: registrados, en trámite y observados.
- Observados: subconjunto de activos que requiere revisión.
- Sustentados: fecha hasta el corte y resultado Aprobado o Desaprobado.
- Próximas sustentaciones: las tres fechas pendientes posteriores al corte más cercanas.

La tabla se ordena por última actualización, busca por nombre, código o escuela
sin distinguir tildes, pagina de seis en seis y permite desplegar un resumen de
solo lectura. Su búsqueda afecta únicamente la tabla. Al cambiar los filtros
generales se restablecen búsqueda, página y resumen abierto.

Los accesos rápidos llevan a expedientes, docentes y reportes. No se implementan
alertas reglamentarias pendientes de formalización.
El panel comparte los registros con el contexto de expedientes; crear o editar
un expediente actualiza los indicadores y tablas de acuerdo con sus filtros.
No hay peticiones de datos, API ni contratos propuestos.

## Expedientes (mock)

Esta sección describe exclusivamente la demostración local. Los expedientes con
`backendId` usan el detalle y las secciones académicas reales descritas más abajo;
no leen ni escriben el almacenamiento DEMO.

- `/expedientes`: listado con búsqueda por número, graduando, código o título del
  trabajo; filtros combinados por escuela, año de ingreso, modalidad y estado.
- `/expedientes/nuevo`: formulario de registro con campos obligatorios, número
  único (sin distinguir mayúsculas), longitudes y fecha de inicio hasta hoy.
- `/expedientes/:id`: datos generales, asesor y jurado, resoluciones, sorteos externos y sustentación.
- `/expedientes/:id/editar`: edición de esos datos. Cancelar no guarda cambios.

La colección compartida en `features/expedientes` se guarda en `sessionStorage`
bajo `unsa.mock-dossiers.v1`. Se conserva al recargar o cerrar la sesión mock en
la misma pestaña; no se envía a ningún servicio. Usar únicamente datos ficticios.
Si el almacenamiento no está disponible, se advierte que los cambios solo duran
hasta la recarga. Los datos inválidos en almacenamiento recuperan la base de ejemplo.

Las escuelas, estados, modalidades y docentes son catálogos de demostración.
Las secciones del detalle se pueden abrir mediante `?seccion=asignaciones`,
`resoluciones`, `sorteos` o `sustentacion`.

- Asesor y jurado se vinculan a resoluciones del expediente. El jurado admite
  cargos parciales y evita repetir docentes entre Presidente, Secretario, Vocal y Accesitario.
- Las resoluciones se registran, buscan y editan conservando sus asociaciones.
  Los números son únicos dentro de cada expediente. Cambiar el tipo no puede
  invalidar asociaciones existentes. El listado de expedientes también busca por
  resolución, asesor e integrante del jurado.
- Los PDF son referencias mock: únicamente nombre y tamaño (hasta 10 MB).
  No se guarda contenido ni se ofrece descarga o carga a un servidor.
- Los sorteos registran resultados realizados externamente, con docentes, fecha
  y resolución. No hay selección aleatoria ni asignación automática del jurado.
- La sustentación registra fecha, resultado y observaciones. Una fecha futura
  solo admite resultado Pendiente. El resultado actualiza el dashboard y la agenda;
  el estado administrativo del expediente se edita por separado.

Los cambios académicos actualizan la fecha y el responsable mock. La edición
básica conserva estas secciones y valida la cronología de sorteos y sustentación.
Los registros de entregas anteriores se recuperan sin exigir información académica;
sus fechas de sustentación se conservan. Los ejemplos Sustentado/Completado se
interpretan como Aprobado mientras no se registre un resultado explícito.

### Expedientes del backend (S9-10)

- El detalle consume `GET /api/v1/expedients/{id}/detail`.
- La sección de resoluciones muestra y administra registros del expediente con
  `/api/v1/resolutions`; el borrado verifica sus vínculos y se bloquea si el
  detalle no se puede comprobar o si la resolución está asociada.
- Asesor y jurado pueden vincularse a resoluciones existentes al guardar.
- La sección de sorteos registra resultados externos, docentes seleccionados,
  fecha y resolución mediante `PUT /api/v1/expedients/{id}/academic`.
- Ese PUT reemplaza el agregado académico completo. El front compone el payload
  con los registros e IDs del detalle, y el backend conserva `fileUrl` de las
  resoluciones existentes. No se envían registros DEMO. Fechas heredadas
  ausentes bloquean el envío hasta que se completen.
- Las acciones de escritura se muestran solo a `ADMIN_GT`. La sustentación y
  aprobación de plan siguen fuera de esta entrega.

## Docentes (mock)

- `/docentes`: catálogo de ocho docentes ficticios con búsqueda por nombre o código,
  filtro por escuela y totales de asesorías y participaciones como jurado.
- `/docentes/:id`: historial con expediente, graduando, trabajo, cargo, estado y
  resolución asociada. Filtros por participación y año de la resolución, con paginación.
- Los enlaces permiten consultar el expediente y sus resoluciones. Los totales de
  la ficha corresponden al historial completo, independientemente de los filtros.

El historial se calcula desde las designaciones guardadas en los expedientes;
no duplica datos. Inicialmente aparece vacío hasta registrar asesorías o jurados.
Editar una designación o resolución actualiza la consulta. Se muestran las
designaciones actuales de expedientes de cualquier año; no se implementa una
auditoría de versiones anteriores. Los resultados de sorteos no son designaciones
y no se cuentan como participaciones del jurado. Todo permanece en el mock local.

## Reportes y Excel (mock)

`/reportes` ofrece cuatro consultas, seleccionables con `?tipo=estadisticas`,
`docentes`, `sorteos` o `trabajos`. Los datos se calculan desde la colección local
de expedientes y responden a los filtros; cambiar de tipo restablece sus filtros.

- Estadísticas: cohortes por año de ingreso, escuela y modalidad, con cantidades
  ingresadas, sustentadas y distribución por estado. Completado representa el
  estado administrativo: no se presenta como un grado emitido, porque el mock
  no registra fecha de graduación ni emisión del grado.
- Asesores y jurados: participaciones en tesis por docente, escuela del expediente
  y año de resolución; incluye cargo, expediente y resolución. Se cuentan
  designaciones actuales, no versiones históricas de una designación.
- Sorteos externos: fecha, expediente, seleccionados y resolución; filtro por
  año del sorteo y escuela. No asigna jurados automáticamente.
- Trabajos sustentados: tesis y artículos ordenados por escuela y año de
  sustentación, con filtros de año, escuela y modalidad. Incluye Aprobado y
  Desaprobado hasta el corte mock (28/09/2026), excluyendo Pendiente.

La exportación genera un `.xlsx` real en el navegador, sin peticiones al backend.
Incluye todas las páginas filtradas en Resultados, indicadores en Resumen y los
filtros, marca UNSA y criterios en otra hoja. Sin resultados, se deshabilita la
descarga. Los textos se escriben como valores, no como fórmulas. ExcelJS se carga
bajo demanda al exportar; su paquete añade aproximadamente 256 KB comprimidos
a esa descarga, separado de la carga inicial de la aplicación.

## Administración con backend

En sesión real, `/administracion` permite descargar la plantilla XLSX del backend,
previsualizar con `POST /data-imports/preview`, confirmar explícitamente y consultar
los lotes guardados. Solo se importan filas VALID; OBSERVED y REJECTED se omiten.
Si se pierde la respuesta de confirmación, se consulta el lote antes de otra acción.
La sección de accesos usa GET/POST /accesses y PATCH /accesses/{id}/active; los
cambios se muestran tras respuesta válida del servidor. No permite desactivar
la propia cuenta desde esta pantalla.

Contrato y pedido al equipo backend en
[ADMINISTRACION_PARA_BACKEND.md](docs/ADMINISTRACION_PARA_BACKEND.md).
La integración mantiene pendientes dos errores HTTP del backend (500 en lugar de
400 para plantilla inválida y de 409 para confirmación repetida).

## Administración en demostración

`/administracion` muestra la carga histórica; `?seccion=accesos` abre la simulación
de accesos administrativos. La plantilla y los datos son de demostración.

La carga inicial permite descargar una plantilla `.xlsx`, leer la hoja
`Expedientes`, revisar cada fila y confirmar solamente los registros válidos.
Admite hasta 5 MB y 500 filas. Conserva encabezados y orden de la plantilla;
Programa puede estar vacío. Las fechas aceptan `AAAA-MM-DD` o celdas de fecha Excel.
Los códigos deben guardarse como texto para conservar ceros iniciales.

- Se rechazan campos inválidos, fórmulas, enlaces, números existentes y todas las
  apariciones de un número repetido dentro del lote. Nunca se sobrescriben registros.
- La previsualización y la descarga de observaciones identifican filas y motivos.
  Cancelar descarta la preparación sin modificar expedientes.
- La plantilla incluye solo datos generales. Todos los registros válidos tienen
  una observación informativa para completar asesor, jurado, resoluciones y
  sustentación en el expediente; no impide importarlos. El total de observados
  es un subconjunto de los importados, no una categoría adicional de rechazados.
- Al confirmar, se vuelven a validar los duplicados. Se guardan los registros y
  metadatos del lote juntos en la colección local: archivo, fecha, responsable y
  cantidades importadas, rechazadas y observadas. El historial incluye cargas
  confirmadas con al menos un registro importado, no intentos fallidos.
- Los expedientes importados se pueden consultar y editar, conservan su origen
  de carga y se reflejan en reportes. La información dura en la misma pestaña.
  Los lotes sirven a la carga inicial; no hay importación periódica automática.

Accesos permite registrar nombres y correos ficticios, buscar, activar y desactivar
administrativos. Rechaza correos duplicados sin distinguir mayúsculas; la cuenta
actual de demostración permanece activa. Persiste en `unsa.mock-access.v1` de
`sessionStorage`. Esta lista no modifica el login, no autentica cuentas reales,
no comprueba pertenencia institucional ni envía invitaciones.

## Comandos

| Comando | Propósito |
| --- | --- |
| `npm run dev` | Servidor local de desarrollo. |
| `npm run typecheck` | Validación TypeScript. |
| `npm run lint` | Análisis estático sin advertencias. |
| `npm run build` | Validación de tipos y compilación en `dist/`. |
| `npm run check` | Lint y compilación. |
| `npm run preview` | Servir la compilación local; requiere build previo. |
| `npm run test:e2e` | Pruebas de acceso mock, sesión, navegación y panel responsive. |

## Estructura

```text
src/
  app/         # Rutas, navegación, layout y páginas provisionales
  features/    # Auth, dashboard, expedientes, docentes, reportes y administración mock
  shared/      # Identidad centralizada y componentes de interfaz
  styles/      # Tailwind y tokens visuales
  main.tsx     # Punto de entrada
mockups/       # Referencias visuales originales
```

Tailwind usa `@tailwindcss/vite` y tokens CSS mediante `@theme`.
Inter se sirve desde el paquete local `@fontsource/inter`.
El escaneo de clases se limita a `src/` para excluir los mockups.

La marca está centralizada en `src/shared/config/brand.ts`. Se utiliza una marca
tipográfica UNSA; el icono académico es genérico y no representa el escudo oficial.
Los componentes compartidos son `Brand`, `Button`, `Badge`, `Card`, `PageHeader`
y `EmptyState`, además de `SelectField`. Los colores semánticos se reservan para estados operativos.

## Verificación en navegador

Instalar Chromium una vez y ejecutar las pruebas:

```sh
npx playwright install chromium
npm run test:e2e
```

Si Microsoft Edge ya está instalado, en PowerShell se puede usar:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm.cmd run test:e2e
```

Las pruebas inician y cierran su servidor en el puerto 4173. Verifican rutas,
recarga, historial, foco por teclado, cierre del menú y ausencia de desborde
horizontal entre 320 y 1920 px. Las capturas quedan en `test-results/`, ignorado
por Git. La compilación incluye también el chequeo de tipos de las pruebas.

## Pruebas automáticas

El frontend cuenta con una suite integral de 33 pruebas autónomas End-to-End con Playwright que verifican la interacción de todos los controles y botones, formularios reactivos, sugerencias de especialidad, filtros y transiciones de estados (RF-GT-02 y RF-GT-05).

La documentación técnica, matriz de validación de botones y reporte de ejecución se encuentra centralizada en:
👉 [Documentación de Pruebas y Validación de Botones (PRUEBAS.md)](./PRUEBAS.md)


## Rutas en despliegue

`vercel.json` configura el retorno a `index.html` para las rutas de la SPA.
En otro alojamiento estático se debe configurar el mismo fallback para permitir
abrir y recargar rutas directamente. No se ha realizado ningún despliegue.

## Variables de entorno

`.env.example` documenta la URL del backend que consume el cliente HTTP.
Copiarlo a `.env.local` y ajustar los valores del ambiente.
`VITE_API_BASE_URL` debe apuntar a la URL base de la API, incluida la ruta
`/api/v1`.
`VITE_AUTH_MODE=real` fuerza el acceso real también en desarrollo; los builds
de QA/producción siempre requieren validación de usuario mediante `/auth/me`.
Todas las variables `VITE_*` son públicas en el navegador: no colocar
contraseñas, claves privadas ni secretos OAuth/JWT.

## Control de versiones

Versionar el código, `package.json`, `package-lock.json` y `.env.example`.
El `.gitignore` excluye dependencias, compilados, cachés, logs, variables locales
y archivos de credenciales. Los mockups ya versionados se mantienen.

Cada entrega se verifica y se detiene para que el responsable haga el commit
y el push antes de autorizar la siguiente.

## Autenticación e Inicio de Paulo

El contrato de las APIs, cambios del frontend, hallazgos para backend y pasos
manuales/automáticos se describen en
[API y pruebas de Paulo](docs/API_Y_PRUEBAS_PAULO.md).
El archivo [OpenAPI](docs/CONTRATO_AUTH_DASHBOARD.openapi.json) permite compartir
los esquemas exactos con backend.

`npm run qa:login` captura la sesión de la aplicación después del ingreso manual
a Google. `npm run qa:auth:api -- --session` verifica la autorización del backend.
`npm run qa:dashboard:db -- --year=2026 --ui` compara SQL, API y las tarjetas
reales. Las comprobaciones reportan diferencias pendientes y devuelven código 1
cuando el backend o el ambiente no cumplen las reglas acordadas.
