# Revisión e integración del 31/10/2026

Se revisaron y aprobaron con la cuenta PauloUNSA los dos PR de Joshep-c, y se
fusionaron a develop en orden de creación, conservando su historial mediante merge:

| PR | Creado (UTC) | Head revisado | Merge a develop | Validación local |
| --- | --- | --- | --- | --- |
| [#7 asesor y jurados](https://github.com/TrustMek7/gestion_grados_front/pull/7) | 27/10 15:11:07 | 8f94281902875ee0b18f4dd356484642e80d2735 | e4cf7a9f598c74d974c7f38426e0cfd0d94f9aca | check + 48/48 Playwright |
| [#8 resoluciones y sorteos](https://github.com/TrustMek7/gestion_grados_front/pull/8) | 27/10 18:43:03 | 3e841503adb55c810ad6f7fc83cfcedc966dc8c0 | 50b44e9a6529e69eaabe85caa22cd04140b09cbf | check + 74/74 Playwright |

No había checks CI asociados a estos PR. La revisión remota deja explícitas las
correcciones de integración pendientes; las aprobaciones no certifican QA real.
Para ejecutarlos en un puerto disponible se usó 4183 y Edge. Solo se adaptó el
origen esperado de una prueba, sin modificar producto en las ramas revisadas.

La rama feature/qa-autenticacion-inicio incorporó origin/develop en 58d020d.
Había conflictos en AuthProvider.tsx y http-client.ts. Se preservó el requisito
de autorización confirmada por /auth/me y la invalidación por 401/403; se conservó
además el control de 204 al eliminar resoluciones aportado por S9.

## Correcciones en la rama de integración

- Enlaces desde Resoluciones usan el número de expediente que espera el router.
  Sin número conocido muestran ID informativo y no un enlace roto.
- Cambiar docente/cargo del jurado recrea las asignaciones modificadas, evitando
  UNIQUE inmediata al intercambiar. Se recuperan IDs del detalle al repetir guardado.
- Antes del reemplazo académico se consulta el detalle reciente y se conservan
  las secciones ajenas. Si la sección del borrador cambió en servidor, se bloquea
  el PUT y se conserva el borrador. La base de comparación pertenece al borrador,
  incluso cuando otra tarjeta actualiza el detalle global.
- Guardados académicos simultáneos de la misma pestaña comparten bloqueo.
  Campos quedan deshabilitados durante guardado; quitar asesor limpia su formulario.
- Quitar sorteo se puede deshacer antes de guardar; se puede eliminar
  explícitamente uno heredado sin fecha. Sin esa decisión no se descarta.
- Las fechas de sorteo se validan también antes del envío y un borrador nuevo
  parcialmente completado no se pierde silenciosamente.
- Las pruebas de S9 validan /auth/me: cuentas sin ADMIN_GT quedan fuera de la
  aplicación. PLAYWRIGHT_PORT permite evitar un puerto ocupado sin detener su servidor.

## Resultado y límites

`npm run check`: aprobado (lint, TypeScript, build). Vite conserva advertencias
de tamaño de bundles, sin errores de compilación.

`PLAYWRIGHT_CHANNEL=msedge PLAYWRIGHT_PORT=4183 npm run test:e2e`:
**97/97 aprobadas** en una ejecución completa, 3,2 minutos. Incluye los cinco
nuevos escenarios de regresión y los casos existentes de sesión, dashboard,
expedientes, docentes, reportes, navegación y resoluciones. Respuestas de API
controladas; no equivalen a una prueba de integración con JWT validado en backend.

Repetición de scripts contra el backend/SQL real el 31/10:

- qa:auth:api detecta /auth/me anónimo 404 y /dashboard anónimo 200 en dev;
  el JWT malformado sí obtiene 401. Sigue pendiente validar el perfil protegido.
- qa:dashboard:db -- --year=2026 detecta active SQL=6/API=8 y orden/contenido de
  recientes distinto del desempate propuesto. La regla de activos debe ratificarse.
- No se repitió ingreso Google ni comparación UI con sesión real en esta revisión.
  La evidencia previa del 30/10 se conserva como histórica, no como ejecución nueva.

El GET previo no cierra carreras entre usuarios: se solicita versión/ETag en
backend. El pedido vigente y sus contratos están en PARA_BACKEND_QA.md.
No se cambió código backend ni se hizo merge/push a main. El checkout original
con modificaciones S9 anteriores se conservó sin resetear.
