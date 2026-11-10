import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { CircleAlert, ClipboardList, FolderOpen, GraduationCap, RefreshCw } from 'lucide-react'
import { getSchools } from '../expedientes/api/catalogs-service'
import { getDashboardMetrics } from './api/dashboard-service'
import type { DashboardMetrics } from './api/dashboard-service'
import type { ExpedientSummary } from '../expedientes/api/api-types'
import { PageHeader } from '../../shared/ui/PageHeader'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { InputField } from '../../shared/ui/InputField'
import { SelectField } from '../../shared/ui/SelectField'
import { StatCard } from './components/StatCard'
import { formatDate } from './dashboard-model'

function currentYear() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric' }).format(new Date())
}
function validateMetrics(value: DashboardMetrics): DashboardMetrics {
  const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
  const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
  if (!value || ![value.total, value.active, value.observed, value.defended].every(count)
    || [value.active, value.observed, value.defended].some((n) => n > value.total)
    || !value.statusDistribution || typeof value.statusDistribution !== 'object' || Array.isArray(value.statusDistribution)
    || !Object.values(value.statusDistribution).every(count)
    || Object.values(value.statusDistribution).reduce((sum, n) => sum + n, 0) !== value.total
    || !Array.isArray(value.upcomingDefenses) || !Array.isArray(value.recentExpedients)
    || (value.asOfDate != null && !date(value.asOfDate))
    || [...value.upcomingDefenses, ...value.recentExpedients].some((row) => !row || !Number.isSafeInteger(row.id) || typeof row.number !== 'string' || typeof row.graduateName !== 'string'
      || (row.defenseDate != null && !date(row.defenseDate)) || (row.updatedAt != null && (typeof row.updatedAt !== 'string' || !date(row.updatedAt.slice(0, 10)))))) {
    throw new Error('El servidor devolvió un resumen incompleto o inconsistente. Reintenta la consulta.')
  }
  return value
}

export function ServerDashboardPage() {
  const [year, setYear] = useState(currentYear)
  const [school, setSchool] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [schoolAttempt, setSchoolAttempt] = useState(0)
  const [catalog, setCatalog] = useState<{ attempt: number; items: { id: number; name: string }[]; error?: string } | null>(null)
  const [result, setResult] = useState<{ key: string; data?: DashboardMetrics; error?: string } | null>(null)
  const validYear = !year || (/^\d{4}$/.test(year) && Number(year) >= 1900)
  const key = `${year}:${school}:${attempt}`
  const data = result?.key === key ? result.data : undefined
  const error = result?.key === key ? result.error : undefined
  const schoolsReady = catalog?.attempt === schoolAttempt && !catalog.error

  useEffect(() => {
    let active = true
    getSchools().then((items) => {
      if (active) setCatalog({ attempt: schoolAttempt, items })
    }).catch(() => { if (active) setCatalog({ attempt: schoolAttempt, items: [], error: 'No se pudieron cargar las escuelas.' }) })
    return () => { active = false }
  }, [schoolAttempt])
  useEffect(() => {
    if (!validYear) return
    const controller = new AbortController()
    getDashboardMetrics(year, school, controller.signal).then(validateMetrics).then((metrics) => {
      if (!controller.signal.aborted) setResult({ key, data: metrics })
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setResult({ key, error: cause instanceof Error ? cause.message : 'No se pudo cargar el panel.' })
    })
    return () => controller.abort()
  }, [year, school, validYear, key])
  useEffect(() => {
    const refresh = () => setAttempt((value) => value + 1)
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])

  return <div className="space-y-6">
    <PageHeader title="Panel de control" description="Resumen de expedientes, estados y sustentaciones de Grados y Títulos." action={<Badge tone="success">Datos del servidor</Badge>} />
    <Card className="space-y-4 p-5">
      <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1.5fr_auto]">
        <InputField label="Año de ingreso" type="number" min={1900} max={9999} value={year} onChange={(event) => setYear(event.target.value)} placeholder="Todos los años" />
        <SelectField label="Escuela profesional" value={school} disabled={!schoolsReady} onChange={(event) => setSchool(event.target.value)}>
          <option value="">Todas las escuelas</option>{catalog?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </SelectField>
        <Button variant="secondary" onClick={() => { setYear(currentYear()); setSchool('') }}>Restablecer filtros</Button>
      </div>
      <p className="text-xs text-muted">Deja el año vacío para consultar todos los años. Los filtros se aplican a todo el panel.</p>
      {!validYear && <p role="alert" className="text-sm text-danger">Ingresa un año de cuatro dígitos a partir de 1900.</p>}
      {catalog?.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-danger"><p>{catalog.error}</p><Button variant="secondary" onClick={() => setSchoolAttempt((value) => value + 1)}>Reintentar escuelas</Button></div>}
      <Button variant="ghost" onClick={() => setAttempt((value) => value + 1)} disabled={!validYear}><RefreshCw size={16} aria-hidden="true" />Actualizar panel</Button>
    </Card>
    {validYear && !data && !error && <p role="status" className="rounded-lg bg-info-soft p-4 text-sm text-info">Cargando indicadores del servidor…</p>}
    {error && <div role="alert" className="space-y-3 rounded-lg bg-danger-soft p-4 text-sm text-danger"><p>{error}</p><Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Reintentar panel</Button></div>}
    {validYear && data && <>
      {data.asOfDate && <p className="text-xs text-muted">Fecha de corte: {formatDate(data.asOfDate)}{data.timeZone ? ` · ${data.timeZone}` : ''}</p>}
      <section aria-label="Indicadores de expedientes" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Expedientes registrados" value={data.total} description="Total para esta selección" icon={ClipboardList} />
        <StatCard title="Expedientes activos" value={data.active} description="Trámites activos para esta selección" icon={FolderOpen} />
        <StatCard title="Expedientes observados" value={data.observed} description="Expedientes con observaciones" icon={CircleAlert} attention />
        <StatCard title="Expedientes sustentados" value={data.defended} description="Sustentaciones realizadas al corte" icon={GraduationCap} />
      </section>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card className="p-5"><h2 className="text-lg font-semibold">Distribución por estado</h2><ul className="mt-5 space-y-4">
          {Object.entries(data.statusDistribution).map(([status, count]) => <li key={status}><div className="mb-2 flex justify-between gap-3 text-sm"><span>{status || 'Sin estado'}</span><span>{count}</span></div><div role="meter" aria-label={status || 'Sin estado'} aria-valuenow={count} aria-valuemin={0} aria-valuemax={Math.max(1, data.total)} aria-valuetext={`${count} de ${data.total} expedientes`} className="h-2 overflow-hidden rounded-full bg-brand-soft"><div className="h-full bg-brand" style={{ width: `${data.total ? count / data.total * 100 : 0}%` }} /></div></li>)}
        </ul>{!data.total && <p className="mt-4 text-sm text-muted">No hay expedientes para los filtros seleccionados.</p>}</Card>
        <Card className="p-5"><h2 className="text-lg font-semibold">Próximas sustentaciones</h2>{data.upcomingDefenses.length ? <ul className="mt-4 divide-y divide-outline">{data.upcomingDefenses.map((row) => <li key={row.id} className="space-y-1 py-3"><p className="text-sm font-semibold">{row.defenseDate ? formatDate(row.defenseDate) : 'Sin fecha registrada'}</p><p className="break-words text-sm">{row.graduateName}</p><DossierLink row={row} /></li>)}</ul> : <p className="mt-4 text-sm text-muted">No hay próximas sustentaciones para esta selección.</p>}</Card>
      </div>
      <Card className="min-w-0 overflow-hidden"><h2 id="recent-server-title" className="p-5 text-lg font-semibold">Expedientes recientes</h2>
        {data.recentExpedients.length ? <div role="region" aria-labelledby="recent-server-title" tabIndex={0} className="overflow-x-auto"><table className="w-full min-w-180 text-left text-sm"><caption className="sr-only">Expedientes recientes del servidor</caption><thead className="border-y border-outline bg-brand-soft/30 text-xs text-muted"><tr>{['Expediente', 'Graduando', 'Escuela', 'Estado', 'Actualización'].map((label) => <th key={label} scope="col" className="px-5 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-outline">{data.recentExpedients.map((row) => <tr key={row.id}><td className="px-5 py-4"><DossierLink row={row} /></td><td className="px-5 py-4">{row.graduateName}</td><td className="px-5 py-4">{row.schoolName || 'Sin registrar'}</td><td className="px-5 py-4">{row.statusName || 'Sin estado'}</td><td className="px-5 py-4">{row.updatedAt ? formatDate(row.updatedAt.slice(0, 10)) : 'Sin fecha registrada'}</td></tr>)}</tbody></table></div> : <p className="p-5 text-sm text-muted">No hay expedientes recientes para esta selección.</p>}
      </Card>
    </>}
    <Card className="flex flex-wrap gap-4 p-5"><Link to="/expedientes" className="text-sm font-semibold text-brand underline">Consultar expedientes</Link><Link to="/docentes" className="text-sm font-semibold text-brand underline">Participación docente</Link><Link to="/reportes" className="text-sm font-semibold text-brand underline">Reportes</Link></Card>
  </div>
}
function DossierLink({ row }: { row: ExpedientSummary }) {
  return <Link to={`/expedientes/${encodeURIComponent(row.number)}`} className="break-words text-sm font-semibold text-brand underline">{row.number}</Link>
}
