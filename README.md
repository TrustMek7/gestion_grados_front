# Gestión de Grados y Títulos — UNSA

Frontend administrativo de la **Universidad Nacional de San Agustín**.

## Estado

Entrega 9: administración y carga histórica, reportes Excel, docentes, expedientes e inicio de sesión
institucional/demo sobre React + Vite + TypeScript + Tailwind CSS. Menú lateral fijo desde 1280 px y
panel modal en pantallas pequeñas, con cierre por Escape, fondo o selección.

Rutas: `/login`, `/inicio`, `/expedientes`, `/docentes`, `/reportes` y `/administracion`.
El proyecto conserva módulos de demostración y una integración parcial con Spring Boot.
Expedientes puede consultar el listado y el detalle del servidor, y crear/editar datos
básicos mediante los endpoints existentes. La academia del expediente, docentes,
reportes, dashboard y administración siguen usando datos de demostración.
El login admite escenarios demo y Google Identity Services cuando se configura su
cliente; el frontend envía el JWT a `/auth/me` y a las peticiones protegidas. La
autorización final corresponde al backend.
La base de API se configura con `VITE_API_BASE_URL` (por defecto,
`http://localhost:8080/api/v1`).
Las referencias originales se conservan en `mockups/`.

## Requisitos y ejecución

Node.js 22.13 o superior de la rama 22, o Node.js 24 o superior, y npm.

Desde `gestion_grados_front`:

```sh
npm ci
npm run dev
```

Abrir la URL indicada por Vite, normalmente http://localhost:5173.
En PowerShell, si se bloquea `npm.ps1`, usar `npm.cmd` en lugar de `npm`,
sin cambiar la política de ejecución del equipo.

## Acceso institucional y demostración

En un navegador normal, con `VITE_GOOGLE_CLIENT_ID` configurado y acceso a Google
Identity Services, la pantalla obtiene una credencial y consulta `/auth/me`. Si no
está disponible el proveedor, o al ejecutar pruebas, **Continuar con Google** ofrece
el escenario autorizado de demostración. En **Escenarios de demostración** también
se puede elegir acceso denegado, error o sesión vencida.

La sesión de interfaz y el token se guardan en `sessionStorage`; cerrar sesión los
elimina. En modo demo, la sesión solo simula el acceso y no autoriza solicitudes
protegidas del backend.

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

## Expedientes (demostración e integración parcial)

- `/expedientes`: listado con búsqueda por número, graduando, código o título del
  trabajo; filtros combinados por escuela, año de ingreso, modalidad y estado.
- `/expedientes/nuevo`: formulario de registro con campos obligatorios, número
  único (sin distinguir mayúsculas), longitudes y fecha de inicio hasta hoy.
- En sesión conectada, el listado consulta `GET /expedients/search`; el detalle usa
  el ID numérico y consulta `GET /expedients/{id}/detail`. La vista conectada muestra
  resoluciones y sus asociaciones con asesor, jurado, sorteos y sustentación.
- El formulario básico usa catálogos y CRUD del backend. La edición de datos básicos
  está conectada, pero sus operaciones se ejecutan como peticiones independientes.
- La vista conectada de datos académicos es de solo lectura: guardar resoluciones,
  asesor, jurado, sorteos, sustentación y cambios de estado aún no está integrado.
- Los expedientes demo mantienen el flujo local de detalle y edición; cancelar no guarda cambios.

La colección de demostración en `features/expedientes` se guarda en `sessionStorage`
bajo `unsa.mock-dossiers.v1`. Se mantiene separada de los resultados del backend;
el dashboard, docentes, reportes y administración siguen leyendo esa colección demo.
Si el almacenamiento no está disponible, se advierte que los cambios solo duran
hasta la recarga. Los datos inválidos en almacenamiento recuperan la base de ejemplo.

La respuesta del backend todavía no incluye grado/título; el front lo presenta como
«No informado», sin asignar un valor ficticio. Si escuela, modalidad o estado no
coinciden con los catálogos/modelos visibles del frontend, el registro se omite del
listado y se muestra un aviso con el conteo.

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

## Administración (mock)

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

`.env.example` documenta una URL propuesta del backend, todavía sin consumir.
Cuando sea necesario, copiarlo a `.env.local` y ajustar los valores.
Todas las variables `VITE_*` son públicas en el navegador: no colocar
contraseñas, claves privadas ni secretos OAuth/JWT.

## Control de versiones

Versionar el código, `package.json`, `package-lock.json` y `.env.example`.
El `.gitignore` excluye dependencias, compilados, cachés, logs, variables locales
y archivos de credenciales. Los mockups ya versionados se mantienen.

Cada entrega se verifica y se detiene para que el responsable haga el commit
y el push antes de autorizar la siguiente.
