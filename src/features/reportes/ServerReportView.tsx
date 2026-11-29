import { useEffect, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { PageHeader } from '../../shared/ui/PageHeader'
import { Badge } from '../../shared/ui/Badge'
import { Card } from '../../shared/ui/Card'
import { Button } from '../../shared/ui/Button'
import { InputField } from '../../shared/ui/InputField'
import { SelectField } from '../../shared/ui/SelectField'
import { getModalities, getSchools, getTeachers } from '../expedientes/api/catalogs-service'
import { yearLabel } from './report-model'
import type { ReportType } from './report-model'
import { emptyServerReportFilters, getReport } from './api/reports-service'
import type { ReportResponse, ServerReportFilters } from './api/reports-service'
import { businessDate, buildServerReport } from './server-report-model'
import { downloadReport } from './export-report'
import { DistributionCards } from './ReportDistribution'
import { ReportResults, ReportTabs } from './ReportResults'

interface Option { id: number; name: string }
interface Catalogs {
  attempt: number
  schools: Option[]
  modalities: Option[]
  teachers: Option[]
  errors: { schools: boolean; modalities: boolean; teachers: boolean }
  error?: string
}

export function ServerReportView({ type }: { type: ReportType }) {
  const [filters, setFilters] = useState<ServerReportFilters>(emptyServerReportFilters)
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  const [catalogs, setCatalogs] = useState<Catalogs | null>(null)
  const [result, setResult] = useState<{ key: string; data?: ReportResponse; error?: string } | null>(null)
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState('')
  const [exportError, setExportError] = useState('')
  const validYear = !filters.year || (/^\d{4}$/.test(filters.year) && Number(filters.year) >= 1900)
  const key = `${type}:${filters.year}:${filters.schoolId}:${filters.modalityId}:${filters.teacherId}:${attempt}`
  const data = result?.key === key ? result.data : undefined
  const error = result?.key === key ? result.error : undefined
  const catalogsReady = catalogs?.attempt === catalogAttempt
  const cutoff = businessDate()
  const schoolName = catalogs?.schools.find((item) => String(item.id) === filters.schoolId)?.name ?? ''
  const report = data && buildServerReport(data, type, cutoff, schoolName)

  useEffect(() => {
    let active = true
    Promise.allSettled([getSchools(), getModalities(), getTeachers()]).then(([schoolResult, modalityResult, teacherResult]) => {
      if (!active) return
      const errors = {
        schools: schoolResult.status === 'rejected',
        modalities: modalityResult.status === 'rejected',
        teachers: teacherResult.status === 'rejected',
      }
      const failedCatalogs = [
        errors.schools ? 'escuelas' : null,
        errors.modalities ? 'modalidades' : null,
        errors.teachers ? 'docentes' : null,
      ].filter((name): name is string => Boolean(name))
      setCatalogs({
        attempt: catalogAttempt,
        schools: schoolResult.status === 'fulfilled' ? schoolResult.value : [],
        modalities: modalityResult.status === 'fulfilled' ? modalityResult.value : [],
        teachers: teacherResult.status === 'fulfilled' ? teacherResult.value.map((item) => ({ id: item.id, name: item.fullName })) : [],
        errors,
        ...(failedCatalogs.length ? { error: `No se pudieron cargar los catálogos de ${failedCatalogs.join(', ')}. Los demás filtros siguen disponibles.` } : {}),
      })
    })
    return () => { active = false }
  }, [catalogAttempt])

  useEffect(() => {
    if (!validYear) return
    const controller = new AbortController()
    getReport(type, filters, controller.signal).then((response) => {
      if (!controller.signal.aborted) setResult({ key, data: response })
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setResult({ key, error: cause instanceof Error ? cause.message : 'No se pudo cargar el reporte.' })
    })
    return () => controller.abort()
  }, [type, filters, validYear, key])

  function filter(name: keyof ServerReportFilters, value: string) {
    setFilters((current) => ({ ...current, [name]: value })); setPage(1); setMessage(''); setExportError('')
  }
  function label(options: Option[] | undefined, id: string, all: string) {
    return options?.find((item) => String(item.id) === id)?.name ?? all
  }
  async function exportExcel() {
    if (!report) return
    setExporting(true); setExportError(''); setMessage('')
    try {
      await downloadReport(report, [
        [yearLabel(type), filters.year || 'Todos'],
        ['Escuela del expediente', label(catalogs?.schools, filters.schoolId, 'Todas')],
        ['Modalidad', type === 'estadisticas' || type === 'trabajos' ? label(catalogs?.modalities, filters.modalityId, 'Todas') : 'Todas'],
        ['Docente', type === 'docentes' ? label(catalogs?.teachers, filters.teacherId, 'Todos') : 'Todos'],
        ['Fecha de consulta', `${cutoff} (America/Lima)`],
      ], `UNSA-${type}-${filters.year || 'todos'}-${cutoff}.xlsx`, 'Servidor de Grados y Títulos')
      setMessage('Archivo Excel generado con todos los resultados y filtros seleccionados.')
    } catch { setExportError('No se pudo generar el archivo. Vuelve a intentar la exportación.') }
    finally { setExporting(false) }
  }

  return <div className="space-y-6">
    <PageHeader title="Reportes" description="Consultas administrativas y estadísticas de Grados y Títulos." action={<div className="flex flex-wrap items-center gap-3"><Badge tone="success">Datos del servidor</Badge><Button disabled={exporting || !report?.table.rows.length} onClick={exportExcel}><Download size={17} aria-hidden="true" />{exporting ? 'Generando Excel…' : 'Exportar a Excel (.xlsx)'}</Button></div>} />
    <ReportTabs type={type} />
    <Card className="p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <InputField label={yearLabel(type)} type="number" min={1900} max={9999} value={filters.year} placeholder="Todos los años" onChange={(event) => filter('year', event.target.value)} />
        <SelectField label="Escuela del expediente" value={filters.schoolId} disabled={!catalogsReady || Boolean(catalogs?.errors.schools)} onChange={(event) => filter('schoolId', event.target.value)}><option value="">{catalogs?.errors.schools ? 'Catálogo de escuelas no disponible' : 'Todas las escuelas'}</option>{catalogs?.schools.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
        {type === 'docentes'
          ? <SelectField label="Docente" value={filters.teacherId} disabled={!catalogsReady || Boolean(catalogs?.errors.teachers)} onChange={(event) => filter('teacherId', event.target.value)}><option value="">{catalogs?.errors.teachers ? 'Catálogo de docentes no disponible' : 'Todos los docentes'}</option>{catalogs?.teachers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
          : type !== 'sorteos' && <SelectField label="Modalidad" value={filters.modalityId} disabled={!catalogsReady || Boolean(catalogs?.errors.modalities)} onChange={(event) => filter('modalityId', event.target.value)}><option value="">{catalogs?.errors.modalities ? 'Catálogo de modalidades no disponible' : 'Todas las modalidades'}</option>{catalogs?.modalities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>}
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => setAttempt((value) => value + 1)} disabled={!validYear}><RefreshCw size={16} aria-hidden="true" />Actualizar reporte</Button>
        <Button variant="ghost" onClick={() => { setFilters(emptyServerReportFilters); setPage(1); setMessage(''); setExportError('') }}>Limpiar filtros</Button>
      </div>
      {!validYear && <p role="alert" className="mt-3 text-sm text-danger">Ingresa un año de cuatro dígitos a partir de 1900.</p>}
      {catalogs?.error && <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-danger"><p>{catalogs.error}</p><Button variant="secondary" onClick={() => setCatalogAttempt((value) => value + 1)}>Reintentar catálogos</Button></div>}
      {report && <p className="mt-3 text-xs leading-5 text-muted">{report.note}</p>}
    </Card>
    {message && <p role="status" className="rounded-lg bg-success-soft p-4 text-sm text-success">{message}</p>}
    {exportError && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{exportError}</p>}
    {validYear && !data && !error && <p role="status" className="rounded-lg bg-info-soft p-4 text-sm text-info">Cargando reporte del servidor…</p>}
    {error && <div role="alert" className="space-y-3 rounded-lg bg-danger-soft p-4 text-sm text-danger"><p>{error}</p><Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Reintentar reporte</Button></div>}
    {validYear && report && <ReportResults report={report} page={page} onPage={setPage} distribution={report.distributions.length > 0 && <DistributionCards total={report.table.rows.length} distributions={report.distributions} />} />}
    <p className="text-xs leading-5 text-muted">El archivo Excel se genera en tu navegador con todas las filas consultadas al servidor y los filtros aplicados.</p>
  </div>
}
