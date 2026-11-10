import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Download } from 'lucide-react'
import { PageHeader } from '../../shared/ui/PageHeader'
import { Card } from '../../shared/ui/Card'
import { Button } from '../../shared/ui/Button'
import { SelectField } from '../../shared/ui/SelectField'
import { useAuth } from '../auth/auth-context'
import { useDossiers } from '../expedientes/dossier-context'
import { modalities, schools } from '../expedientes/dossier-model'
import { mockTeachers, teacherName } from '../docentes/docentes.mock'
import { referenceDate } from '../dashboard/dashboard.mock'
import { buildReport, emptyReportFilters, reportTypes, reportYears, yearLabel } from './report-model'
import type { ReportFilters, ReportType } from './report-model'
import { downloadReport } from './export-report'
import { ReportDistribution } from './ReportDistribution'
import { ReportResults, ReportTabs } from './ReportResults'
import { ServerReportView } from './ServerReportView'

export function ReportsPage() {
  const { state } = useAuth()
  const [params] = useSearchParams()
  const requested = params.get('tipo') ?? 'estadisticas'
  const type: ReportType = Object.hasOwn(reportTypes, requested) ? requested as ReportType : 'estadisticas'
  return state.status === 'authenticated' && !state.isDemo ? <ServerReportView key={type} type={type} /> : <ReportView key={type} type={type} />
}

function ReportView({ type }: { type: ReportType }) {
  const { records } = useDossiers()
  const [filters, setFilters] = useState<ReportFilters>(emptyReportFilters)
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const report = buildReport(records, type, filters, referenceDate)
  function filter(key: keyof ReportFilters, value: string) { setFilters((current) => ({ ...current, [key]: value })); setPage(1); setMessage(''); setError('') }
  async function exportExcel() {
    setExporting(true); setError(''); setMessage('')
    try {
      await downloadReport(report, [['Año', filters.year || 'Todos'], ['Escuela del expediente', filters.school || 'Todas'], ['Modalidad', type === 'docentes' ? 'Tesis' : type === 'sorteos' ? 'Todas' : filters.modality || 'Todas'], ['Docente', filters.teacher ? teacherName(filters.teacher) : 'Todos'], ['Corte mock', referenceDate]], `UNSA-${type}-${filters.year || 'todos'}-mock.xlsx`)
      setMessage('Archivo Excel generado con todos los resultados y filtros seleccionados.')
    } catch { setError('No se pudo generar el archivo. Vuelve a intentar la exportación.') }
    finally { setExporting(false) }
  }
  return <div className="space-y-6">
    <PageHeader title="Reportes" description="Consultas administrativas y estadísticas de demostración UNSA." action={<Button disabled={exporting || !report.table.rows.length} onClick={exportExcel}><Download size={17} aria-hidden="true" />{exporting ? 'Generando Excel…' : 'Exportar a Excel (.xlsx)'}</Button>} />
    <ReportTabs type={type} />
    <Card className="p-5 sm:p-6"><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><SelectField label={yearLabel(type)} value={filters.year} onChange={(event) => filter('year', event.target.value)}><option value="">Todos los años</option>{reportYears(records).map((year) => <option key={year}>{year}</option>)}</SelectField><SelectField label="Escuela del expediente" value={filters.school} onChange={(event) => filter('school', event.target.value)}><option value="">Todas las escuelas</option>{schools.map((school) => <option key={school}>{school}</option>)}</SelectField>{type === 'docentes' ? <SelectField label="Docente" value={filters.teacher} onChange={(event) => filter('teacher', event.target.value)}><option value="">Todos los docentes</option>{mockTeachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</SelectField> : type !== 'sorteos' && <SelectField label="Modalidad" value={filters.modality} onChange={(event) => filter('modality', event.target.value)}><option value="">Todas las modalidades</option>{modalities.map((modality) => <option key={modality}>{modality}</option>)}</SelectField>}</div><div className="mt-4 flex justify-end"><Button variant="ghost" onClick={() => { setFilters(emptyReportFilters); setPage(1); setMessage(''); setError('') }}>Limpiar filtros</Button></div><p className="mt-3 text-xs leading-5 text-muted">{report.note}</p></Card>
    {message && <p role="status" className="rounded-lg bg-success-soft p-4 text-sm text-success">{message}</p>}
    {error && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{error}</p>}
    <ReportResults report={report} page={page} onPage={setPage} distribution={type === 'estadisticas' && <ReportDistribution table={report.table} />} />
    <p className="text-xs leading-5 text-muted">Datos ficticios. El archivo Excel se genera localmente en tu navegador con la marca UNSA y los criterios de esta consulta.</p>
  </div>
}
