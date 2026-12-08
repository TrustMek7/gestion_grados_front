import { normalizeSearch } from '../dashboard/dashboard-model'
import { groupDefendedWorks } from './report-model'
import type { ReportData, ReportType } from './report-model'
import type { ReportCell, ReportResponse } from './api/report-types'

export type Distribution = [title: string, values: [label: string, count: number][]]
export interface ServerReportData extends ReportData { distributions: Distribution[] }

/** Fecha actual de negocio (America/Lima) en formato YYYY-MM-DD. */
export function businessDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

function text(cell: ReportCell | undefined) {
  return cell == null ? '' : String(cell)
}

function column(response: ReportResponse, name: string) {
  const index = response.columns.indexOf(name)
  return (row: ReportCell[]) => text(index < 0 ? undefined : row[index])
}

function countBy(values: string[], empty: string): [string, number][] {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value || empty, (counts.get(value || empty) ?? 0) + 1)
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'))
}

function isDefended(date: string, result: string, cutoff: string) {
  const normalized = normalizeSearch(result)
  return Boolean(date && date <= cutoff && normalized && normalized !== 'pendiente')
}

/**
 * Convierte la respuesta tabular del backend en indicadores y tabla visibles.
 * schoolName solo se aplica en el reporte docente, cuya ruta no acepta schoolId.
 */
export function buildServerReport(response: ReportResponse, type: ReportType, cutoff: string, schoolName = ''): ServerReportData {
  const rows = response.rows.map((row) => row.map(text))
  const table = { title: response.title, columns: response.columns, rows }

  if (type === 'docentes') {
    const school = column(response, 'Escuela')
    const visible = response.rows.filter((row) => !schoolName || school(row) === schoolName)
    const participation = column(response, 'Participación')
    const expedient = column(response, 'Expediente')
    const teacher = column(response, 'Docente')
    const shown = response.columns.filter((name) => name !== 'ID docente' && name !== 'Docente')
    const pick = shown.map((name) => column(response, name))
    const advisories = visible.filter((row) => normalizeSearch(participation(row)).includes('asesor')).length
    return {
      note: 'Año de la fecha de designación (resolución o asignación); escuela del expediente. Incluye las participaciones actualmente registradas de todos los docentes o del docente elegido.',
      stats: [['Asesorías', advisories], ['Como jurado', visible.length - advisories], ['Expedientes asociados', new Set(visible.map(expedient)).size]],
      table: { title: response.title, columns: ['Docente', ...shown], rows: visible.map((row) => [teacher(row) || 'Sin registrar', ...pick.map((get) => get(row))]) },
      distributions: [],
    }
  }

  if (type === 'sorteos') {
    const teachers = column(response, 'Docentes')
    const expedient = column(response, 'Expediente')
    const selected = response.rows.flatMap((row) => teachers(row).split(';').map((name) => name.trim()).filter(Boolean))
    return {
      note: 'Año y semestre de realización del sorteo (enero–junio o julio–diciembre); escuela del expediente. Resultados registrados de sorteos externos a la aplicación.',
      stats: [['Sorteos registrados', rows.length], ['Docentes seleccionados', new Set(selected).size], ['Expedientes', new Set(response.rows.map(expedient)).size]],
      table,
      distributions: [],
    }
  }

  if (type === 'trabajos') {
    const modality = column(response, 'Modalidad')
    const theses = response.rows.filter((row) => normalizeSearch(modality(row)).includes('tesis')).length
    return {
      note: `Trabajos agrupados por escuela y año de sustentación. Incluye sustentaciones hasta ${cutoff} en Lima con un resultado registrado distinto de Pendiente.`,
      stats: [['Trabajos sustentados', rows.length], ['Tesis', theses], ['Otras modalidades', rows.length - theses]],
      table: groupDefendedWorks(table),
      distributions: [],
    }
  }

  const status = column(response, 'Estado')
  const modality = column(response, 'Modalidad')
  const defenseDate = column(response, 'Sustentación')
  const result = column(response, 'Resultado')
  return {
    note: `Expedientes por año de ingreso, escuela y modalidad. Sustentados: resultado registrado hasta ${cutoff}. Completados es un estado del expediente y no acredita por sí solo la emisión del grado.`,
    stats: [
      ['Expedientes ingresados', rows.length],
      ['Sustentados', response.rows.filter((row) => isDefended(defenseDate(row), result(row), cutoff)).length],
      ['Completados', response.rows.filter((row) => normalizeSearch(status(row)) === 'completado').length],
    ],
    table,
    distributions: [
      ['Distribución por estado', countBy(response.rows.map(status), 'Sin estado')],
      ['Distribución por modalidad', countBy(response.rows.map(modality), 'Sin modalidad')],
    ],
  }
}
