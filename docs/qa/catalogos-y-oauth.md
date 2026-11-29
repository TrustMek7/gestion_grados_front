# Preparación de QA: catálogos, datos de prueba y OAuth

## Catálogos del formulario

El formulario consulta los endpoints autenticados:

- `GET /api/v1/catalogs/schools`
- `GET /api/v1/catalogs/degree-modalities`
- `GET /api/v1/catalogs/expedient-statuses`

El formulario identifica cuál petición falló o devolvió una lista sin opciones activas. Una respuesta fallida ya no oculta las opciones de los otros catálogos. El registro se bloquea solo cuando falta un catálogo obligatorio para el modo seleccionado. La pantalla de reportes también conserva los filtros que sí cargaron.

## Datos de prueba locales

Las APIs de docentes, expedientes, historial, sorteos, sustentaciones y reportes ya existen en el backend. La base de historial es la tabla `data_imports`; la interfaz administrativa tiene la sección **Carga histórica inicial** y el **Historial de lotes**. Si no hay lotes, la interfaz muestra ese estado vacío; no significa que falten la tabla o el módulo.

Para preparar una base Docker local de desarrollo:

1. Verificar que el backend esté usando el perfil `dev` y que la base corresponda al contenedor local `grado-db`.
2. Ejecutar el script idempotente `scripts/seed_catalogos_dev.sql` desde el repositorio backend. Añade escuelas, modalidades, estados y docentes de prueba sin borrar registros.
3. Para crear expedientes y actividad académica ficticia, usar la prueba optativa `com.claudecoders.grades.simulation.DevDataSimulation` del backend con `SIMULATION=true`, `SIMULATION_EMAIL` de un administrador activo y un PDF de prueba en `SIMULATION_PDF_DIR`. La prueba agrega expedientes, resoluciones, asesorías, jurados, sorteos, sustentaciones y una carga histórica; se niega a repetir la simulación si encuentra expedientes `GT-`.
4. Confirmar en el dashboard, los reportes, las fichas de docentes y **Historial de lotes** que los datos se consultan desde el servidor.

Esta preparación es exclusiva para la base de desarrollo local. Los datos ficticios no se deben cargar en producción ni en una base compartida con información real.

## Pruebas automatizadas

Desde el repositorio frontend:

```powershell
$env:PLAYWRIGHT_PORT = '4183'
$env:PLAYWRIGHT_PDF_OFF_PORT = '4184'
npx playwright test tests/expediente-catalogos-form.spec.ts tests/auth-backend.spec.ts tests/reportes-backend.spec.ts
```

Las pruebas cubren catálogos poblados, catálogo vacío, falla y reintento aislados, filtro por docente y reportes, cancelación del prompt, cancelación desde la interfaz y respuesta de Google sin credencial. Playwright sustituye Google Identity Services y las respuestas de API: no usa ni extrae cookies de Google, ni modifica la sesión institucional real.

Para una validación manual real, usar únicamente `localhost` y el cliente OAuth de desarrollo autorizado para ese origen. Iniciar el flujo en `/login`, cancelar el diálogo de Google y comprobar que el usuario permanezca en la página de acceso, que el botón pueda volver a usarse y que no se guarde una sesión. En el overlay del frontend, **Cancelar** restablece de inmediato el control si Google no envía una respuesta. GIS también comunica momentos omitidos y descartados del prompt; el frontend limpia el estado de espera cuando recibe esas notificaciones, según la [guía oficial de Google Identity Services](https://developers.google.com/identity/gsi/web/guides/display-google-one-tap).
