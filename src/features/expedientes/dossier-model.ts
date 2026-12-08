import { dashboardDossiers } from '../dashboard/dashboard.mock'
import type { Dossier, DossierInput } from './types'
import { academicData, isAcademicData, validateAcademic } from './academic/academic-model'

export const storageKey = 'unsa.mock-dossiers.v1'
export const schools = ['Administración', 'Economía', 'Educación', 'Ingeniería Civil', 'Ingeniería de Sistemas']
export const modalities = ['Tesis', 'Artículo de investigación'] as const
export const degrees = ['Bachiller', 'Título profesional'] as const
export const statuses = ['Registrado', 'En trámite', 'Observado', 'Sustentado', 'Completado'] as const
export const statusLifecycle = ['Registrado', 'En trámite', 'Sustentado', 'Completado'] as const

export const schoolPrograms: Record<string, string[]> = {
  'Administración': ['Gestión Pública', 'Marketing y Finanzas', 'Recursos Humanos', 'Negocios Internacionales'],
  'Economía': ['Economía Pública', 'Finanzas y Proyectos', 'Desarrollo Regional'],
  'Educación': ['Ciencias Sociales', 'Lengua y Literatura', 'Matemática e Informática', 'Educación Primaria'],
  'Ingeniería Civil': ['Estructuras', 'Geotecnia', 'Hidráulica y Ambiental', 'Transportes'],
  'Ingeniería de Sistemas': ['Ingeniería de Software', 'Seguridad de la Información', 'Gestión de TI', 'Ciencia de Datos'],
}

export const statusDescriptions: Record<string, string> = {
  'Registrado': 'Expediente nuevo registrado en el sistema; pendiente de revisión inicial y asignaciones.',
  'En trámite': 'En proceso regular de gestión académica (dictámenes, designación de jurados o sorteos).',
  'Observado': 'El trámite cuenta con observaciones administrativas o académicas pendientes de subsanar.',
  'Sustentado': 'La sustentación del trabajo de investigación ha sido llevada a cabo.',
  'Completado': 'Trámite concluido formalmente con expedición de resolución y cierre administrativo.',
}

export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

export function initialDossiers(): Dossier[] {
  return dashboardDossiers.map((record, index) => ({
    ...record, studentCode: `DEMO-GR-${String(index + 1).padStart(4, '0')}`,
    program: '',
    observations: record.status === 'Observado' ? 'Pendiente de subsanación de observaciones reglamentarias y actualización de requisitos.' : '',
    updatedBy: 'Carga de demostración', updatedAtTime: record.updatedAt + 'T12:00:00Z',
  }))
}

export function sanitizeText(text: string): string {
  if (!text) return ''
  return text
    .replace(/Sof\?a/g, 'Sofía')
    .replace(/Nicol\?s/g, 'Nicolás')
    .replace(/Luc\?a/g, 'Lucía')
    .replace(/Valeria N\?+ez/g, 'Valeria Núñez')
    .replace(/Andr\?s/g, 'Andrés')
    .replace(/Joaqu\?n/g, 'Joaquín')
    .replace(/H\?ctor/g, 'Héctor')
    .replace(/Le\?n/g, 'León')
    .replace(/Ingenier\?a/g, 'Ingeniería')
    .replace(/Administraci\?n/g, 'Administración')
    .replace(/Econom\?a/g, 'Economía')
    .replace(/Educaci\?n/g, 'Educación')
    .replace(/Gesti\?n/g, 'Gestión')
    .replace(/P\?blica/g, 'Pública')
    .replace(/Art\?culo/g, 'Artículo')
    .replace(/investigaci\?n/g, 'investigación')
    .replace(/tr\?mite/g, 'trámite')
    .replace(/Organizaci\?n/g, 'Organización')
    .replace(/acad\?micos/g, 'académicos')
    .replace(/Evaluaci\?n/g, 'Evaluación')
    .replace(/atenci\?n/g, 'atención')
    .replace(/Informaci\?n/g, 'Información')
    .replace(/An\?lisis/g, 'Análisis')
    .replace(/Planificaci\?n/g, 'Planificación')
    .replace(/Visualizaci\?n/g, 'Visualización')
    .replace(/Distribuci\?n/g, 'Distribución')
    .replace(/Clasificaci\?n/g, 'Clasificación')
    .replace(/Sustentaci\?n/g, 'Sustentación')
    .replace(/T\?tulo/g, 'Título')
}

export function sanitizeDossier(record: Dossier): Dossier {
  return {
    ...record,
    graduate: sanitizeText(record.graduate),
    school: sanitizeText(record.school),
    program: sanitizeText(record.program),
    modality: sanitizeText(record.modality) as Dossier['modality'],
    status: sanitizeText(record.status) as Dossier['status'],
    research: sanitizeText(record.research),
    observations: record.observations ? sanitizeText(record.observations) : '',
  }
}

export function readDossiers(): Dossier[] {
  try {
    const data: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
    if (Array.isArray(data) && data.length > 0 && data.every(isDossier) && new Set(data.map((item) => item.id.toUpperCase())).size === data.length) {
      return (data as Dossier[]).map(sanitizeDossier)
    }
  } catch { /* El prototipo puede funcionar sin almacenamiento. */ }
  return initialDossiers().map(sanitizeDossier)
}

function isDossier(value: unknown): value is Dossier {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  const strings = ['id', 'graduate', 'studentCode', 'school', 'program', 'degree', 'modality', 'status', 'openedAt', 'updatedAt', 'research', 'updatedBy', 'updatedAtTime']
  if (!strings.every((key) => typeof record[key] === 'string')) return false
  if (record.observations !== undefined && typeof record.observations !== 'string') return false
  if (record.importBatch !== undefined) {
    if (!record.importBatch || typeof record.importBatch !== 'object') return false
    const batch = record.importBatch as Record<string, unknown>
    if (!['id', 'file', 'date', 'user'].every((key) => typeof batch[key] === 'string')
      || !Number.isFinite(Date.parse(batch.date as string))
      || !['total', 'accepted', 'rejected', 'observed'].every((key) => typeof batch[key] === 'number' && Number.isInteger(batch[key]) && (batch[key] as number) >= 0)) return false
  }
  return statuses.some((status) => status === record.status)
    && degrees.some((degree) => degree === record.degree)
    && modalities.some((modality) => modality === record.modality)
    && schools.includes(record.school as string)
    && validDate(record.openedAt as string) && validDate(record.updatedAt as string)
    && (record.defenseAt === undefined || (typeof record.defenseAt === 'string' && validDate(record.defenseAt)))
    && (record.academic === undefined || (isAcademicData(record.academic) && validateAcademic(record.academic, record.openedAt as string, today()).length === 0))
}

export function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}

export function validateDossier(input: DossierInput, records: Dossier[], previousId?: string) {
  const errors: Partial<Record<keyof DossierInput, string>> = {}
  if (!/^[A-Z0-9][A-Z0-9-]{2,39}$/i.test(input.id)) errors.id = 'Usa entre 3 y 40 letras, números o guiones.'
  else if (records.some((record) => record.id !== previousId && record.id.toUpperCase() === input.id.toUpperCase())) errors.id = 'Este número de expediente ya existe.'
  if (!input.graduate.trim() || input.graduate.trim().length > 300) errors.graduate = 'Ingresa los nombres y apellidos (máximo 300 caracteres).'
  else if (!/^[\p{L}][\p{L}\p{M}]*(?:[ '’-]+[\p{L}][\p{L}\p{M}]*)*$/u.test(input.graduate.trim())) errors.graduate = 'Usa letras, espacios, apóstrofes o guiones en los nombres y apellidos.'
  if (!input.studentCode.trim() || input.studentCode.length > 30) errors.studentCode = 'Ingresa un código de graduando (máximo 30 caracteres).'
  if (!schools.includes(input.school)) errors.school = 'Selecciona una escuela profesional.'
  if (input.program.length > 120) errors.program = 'Usa un máximo de 120 caracteres.'
  if (input.observations && input.observations.length > 500) errors.observations = 'Las observaciones no pueden superar los 500 caracteres.'
  if (!validDate(input.openedAt) || input.openedAt > today()) errors.openedAt = 'Ingresa una fecha válida que no sea posterior a hoy.'
  if (!input.research.trim() || input.research.length > 300) errors.research = 'Ingresa el título del trabajo (máximo 300 caracteres).'
  if (!degrees.some((degree) => degree === input.degree)) errors.degree = 'Selecciona un grado.'
  if (!modalities.some((modality) => modality === input.modality)) errors.modality = 'Selecciona una modalidad.'
  if (!statuses.some((status) => status === input.status)) errors.status = 'Selecciona un estado.'
  const previous = records.find((record) => record.id === previousId)
  if (previous && validDate(input.openedAt) && validateAcademic(academicData(previous), input.openedAt, today()).length > 0) errors.openedAt = 'La fecha de inicio no puede ser posterior a los sorteos o la sustentación registrados.'
  return errors
}
