# Revalidación de expedientes, docentes y reportes

Validar en QA con los dos repositorios actualizados. El frontend consume los
contadores `advisorCount` y `juryCount` de `GET /api/v1/teachers/directory`.

| Casos | Comprobación |
| --- | --- |
| CP-RF-GT-21-A, 21-K, 21-M; 03-E, 03-H, 04-G | Crear un expediente y volver a él desde el listado. Abrir **Editar datos básicos**, cambiar un campo permitido, guardar y recargar. Comprobar datos y auditoría. |
| CP-RF-GT-11-B, 11-G | Buscar un expediente por el nombre del asesor y luego por una resolución ligada. Verificar que aparezca antes y después de combinar la búsqueda con un filtro compatible. |
| RF-GT-12 | Comparar los contadores de Lucía Salazar con sus designaciones vigentes en el historial del mismo entorno. |
| CP-RF-GT-08-C | Ingresar una fecha válida para un sorteo nuevo sin seleccionar docentes. La pantalla avisa y bloquea el guardado. La API rechaza con 400 una solicitud de alta que contenga un sorteo sin docentes. |
| CP-RF-GT-12-H | Ejecutar `scripts/seed_docente_sin_participaciones_qa.sql` del backend en QA después de cargar los datos de prueba. Buscar **QA Docente Sin Participaciones**. Su tarjeta debe mostrar 0 y 0 y su historial debe estar vacío. |
| CP-RF-GT-16-E | Abrir **Trabajos sustentados** con casos de más de una escuela y más de un año. Verificar los encabezados por escuela y año de sustentación. La exportación conserva ese orden y todas las filas. |

## Criterios para confirmar con Producto

| Casos | Comportamiento técnico actual y decisión pendiente |
| --- | --- |
| CP-RF-GT-05-H, 05-I | Los estados se leen del catálogo y la API permite seleccionar un estado activo. **En subsanación** no viene en el catálogo de desarrollo. Confirmar si debe existir y en qué condiciones se puede reabrir un expediente completado. |
| CP-RF-GT-06-E, 08-E, 07-G, 07-J, 13-H | El reemplazo académico permite omitir la resolución de un asesor, jurado o sorteo. Admite el cargo de accesitario y cuenta las designaciones vigentes del historial. Confirmar cuándo exigir la resolución, la compatibilidad entre roles y si el accesitario es obligatorio o debe contarse por separado. |
| CP-RF-GT-13-F, 14-C, 15-J, 21-J | El reporte admite seleccionar un docente concreto o consultar todos. El reporte de sorteos filtra por año. **Sustentados** usa la fecha de corte y un resultado registrado distinto de pendiente. **Completados** es un estado. Confirmar el alcance de **Todos los docentes**, el periodo semestral y la fuente y definición de **Graduados**. |
| CP-RF-GT-21-L, 09-C, 04-F, 09-G | La API exige unicidad del número de resolución dentro del expediente sin distinguir mayúsculas. Límites actuales: número de expediente y de resolución, 100 caracteres cada uno; tipo de resolución, 50; PDF, 10 MiB. Confirmar los campos de negocio que deben quedar protegidos y si se requieren límites adicionales. |
