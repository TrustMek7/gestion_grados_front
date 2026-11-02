# Integración con backend main · 2 de noviembre de 2026

Se contrastó el pedido entregado el 31/10 con el backend descargado:
`main` y `origin/main` en `11f1b0332b93b8f5128190df377c29e9e15f2038`.
No se modificó código ni configuración del repositorio backend.

## Implementado y compatible con el frontend

- Autorización de rutas de negocio también en dev/test: JWT, usuario registrado,
  activo, rol y dominio institucional. Configuración de audience en prod.
- /auth/me conserva el DTO y googleSubject nullable. El cliente OAuth configurado
  coincide con frontend y CORS permite localhost:5173.
- /dashboard conserva los siete campos existentes, añade asOfDate/timeZone en
  America/Lima y aplica filtros a conteos y listas. Corrige activos y orden de
  recientes. Resultado vacío/nulo/Pendiente se considera pendiente para próximas.
- CRUD de resoluciones actualiza fecha/responsable del expediente en la misma
  transacción; protege eliminación y traslado de resoluciones referenciadas.
- Swagger documenta Bearer, parámetros, nulabilidad y errores comunes.
- /academic conserva su reemplazo transaccional. No necesita cambios de payload
  para las pantallas de asesor, jurados y sorteos integradas en los PR #7/#8.

La API de main conserva POST/PUT /expedients por ID numérico con graduateId;
/complete es una operación independiente. El diagnóstico anterior de rutas
principales por código correspondía a otra rama (2e20770), no a este main.

## Ajustes realizados en frontend

- Tipo de googleSubject alineado con null.
- Comparación SQL/API alineada con estados sin tildes y próximas con resultado
  vacío/nulo, además de validar fecha de corte y zona horaria.
- `qa:dashboard:db -- --session` permite comparar SQL/API con sesión de aplicación
  sin abrir navegador. `--ui` comprueba también las tarjetas.
- El control de acceso API comprueba asimismo catálogos, resoluciones y búsqueda
  de expedientes; ya no espera acceso anónimo en dev.
- Contrato de referencia 1.2.0 y documentación de pendientes actualizados. No se
  añadieron endpoints ni cabeceras de propuestas que el backend todavía no soporta.

## Validación automatizada

- Backend: `gradle --no-daemon check`, **14 pruebas aprobadas**, sin fallos ni
  errores en los seis reportes JUnit: autorización 3, dashboard 3, orden 2,
  expedientes 2, resoluciones 3 y OpenAPI 1. Incluye Spotless y compilación.
- Se ejecutó en una copia temporal dentro del contenedor, con una base PostgreSQL
  separada, eliminada al terminar. No se ejecutaron fixtures contra los datos de
  trabajo. Los XML se conservaron en build/qa-main-test-results del backend.
- Frontend: `npm run check` aprobado y **97/97 Playwright** en Edge, puerto 4183,
  en una sola ejecución. Son pruebas de UI/contrato con respuestas controladas.
- Logs locales ignorados: .cache/backend-main-check-linux.log,
  .cache/backend-main-front-check.log y .cache/backend-main-front-tests.log.

Con la API principal en ejecución también aprobaron **6/6 comprobaciones HTTP**:
401 sin token en auth/me, dashboard, schools, resolutions y expedients/search,
y 401 con token malformado. Los accesos anónimos antes permitidos en dev ya no
se reproducen. Swagger responde sin autenticación, como corresponde.

## Pendientes expresamente separados

Adjuntos administrados de resoluciones y ETag/If-Match siguen sin implementarse:
eran propuestas que requieren coordinación y todavía no tienen consumo frontend.
Las reglas de indicadores adoptadas para QA siguen pendientes de ratificación PO.
El editor frontend de sustentación y los demás módulos del reparto mantienen su
alcance independiente. Esta integración no equivale a declarar terminado todo el sistema.
