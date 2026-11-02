import { useState, useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, UsersRound } from 'lucide-react'
import { Card } from '../../shared/ui/Card'
import { PageHeader } from '../../shared/ui/PageHeader'
import { SelectField } from '../../shared/ui/SelectField'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { EmptyState } from '../../shared/ui/EmptyState'
import { formatDate, statusTone } from '../dashboard/dashboard-model'
import { normalizeSearch } from '../dashboard/dashboard-model'
import { useDossiers } from '../expedientes/dossier-context'
import { mockTeachers } from './docentes.mock'
import { teacherHistory, type TeacherHistoryItem, type MockTeacher } from './teacher-history'
import { useTeacherDetail } from './api/use-teachers-page'
import type { TeacherResponse } from './api/teacher-types'

function participationRole(participation: string): string {
  if (!participation) return ''
  const trimmed = participation.trim()
  const lower = trimmed.toLowerCase()
  if (lower === 'asesor') return 'Asesor'
  if (lower.startsWith('jurado')) return trimmed
  if (lower.includes('presidente')) return 'Jurado · Presidente'
  if (lower.includes('secretario')) return 'Jurado · Secretario'
  if (lower.includes('vocal')) return 'Jurado · Vocal'
  return trimmed
}

export function TeacherDetailPage() {
  const { id } = useParams()
  return <TeacherDetailContent key={id} />
}

function TeacherDetailContent() {
  const { id } = useParams()
  const { records, syncStatus } = useDossiers()
  const isDemo = syncStatus === 'local'
  const [role, setRole] = useState('')
  const [year, setYear] = useState('')
  const [page, setPage] = useState(1)

  const mockTeacher = isDemo
    ? mockTeachers.find((t) => t.id === id || normalizeSearch(t.id).includes(normalizeSearch(id as string)))
    : null
  const { teacher, history, loading, error, notFound, reload } = useTeacherDetail(id ?? '', !isDemo)

  const activeTeacher: TeacherResponse | MockTeacher | null = (isDemo ? mockTeacher : teacher) ?? null
  const activeHistory: TeacherHistoryItem[] = isDemo && mockTeacher
    ? teacherHistory(records ?? [], String(mockTeacher.id))
    : history

  const results = useMemo(() => {
    return activeHistory.filter((item) => {
      const isAsesor = item.participation.toLowerCase().includes('asesor')
      const roleMatch = !role || (role === 'Asesor' ? isAsesor : !isAsesor)
      const yearMatch = !year || (item.resolution?.date?.startsWith(year) ?? false)
      return roleMatch && yearMatch
    })
  }, [activeHistory, role, year])

  const totalPages = Math.max(1, Math.ceil(results.length / 6))
  const currentPage = Math.min(page, totalPages)

  if (isDemo && !mockTeacher) {
    return (
      <div className="space-y-6">
        <Link to="/docentes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a docentes
        </Link>
        <Card>
          <h1 className="sr-only">Docente no encontrado</h1>
          <EmptyState
            icon={UsersRound}
            title="Docente no encontrado"
            description="El docente solicitado no existe en el sistema."
          />
        </Card>
      </div>
    )
  }

  if (!isDemo && notFound) {
    return (
      <div className="space-y-6">
        <Link to="/docentes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a docentes
        </Link>
        <Card>
          <h1 className="sr-only">Docente no encontrado</h1>
          <EmptyState
            icon={UsersRound}
            title="Docente no encontrado"
            description="El docente solicitado no existe en el sistema."
          />
        </Card>
      </div>
    )
  }

  if (!isDemo && loading) {
    return (
      <div className="space-y-6">
        <Link to="/docentes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a docentes
        </Link>
        <Card>
          <p className="text-center py-8">Cargando...</p>
        </Card>
      </div>
    )
  }

  if (!isDemo && error) {
    return (
      <div className="space-y-6">
        <Link to="/docentes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a docentes
        </Link>
        <Card className="p-5 sm:p-6">
          <div role="alert" className="space-y-3">
            <h1 className="text-lg font-semibold text-danger">Error al cargar docente</h1>
            <p className="text-sm text-danger">{error}</p>
            <Button variant="secondary" onClick={reload}>Reintentar</Button>
          </div>
        </Card>
      </div>
    )
  }

  if (!activeTeacher) {
    return (
      <div className="space-y-6">
        <Link to="/docentes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
          <ArrowLeft size={16} aria-hidden="true" /> Volver a docentes
        </Link>
        <Card>
          <h1 className="sr-only">Docente no encontrado</h1>
          <EmptyState
            icon={UsersRound}
            title="Docente no encontrado"
            description="El docente solicitado no existe en el sistema."
          />
        </Card>
      </div>
    )
  }

  const teacherName = (activeTeacher as TeacherResponse).fullName ?? (activeTeacher as MockTeacher).name
  const documentDisplay = (activeTeacher as TeacherResponse).documentNumber ?? ''
  const schoolDisplay = isDemo ? (mockTeacher as MockTeacher | undefined)?.school : ''
  const headerDescription = schoolDisplay ? `${documentDisplay} · ${schoolDisplay}` : documentDisplay

  const asesoriasCount = activeHistory.filter((item) => item.participation.toLowerCase().includes('asesor')).length
  const juradoCount = activeHistory.filter((item) => !item.participation.toLowerCase().includes('asesor')).length
  const expedientesCount = new Set(activeHistory.map((item) => item.record.id)).size

  return (
    <div className="space-y-6">
      <Link to="/docentes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
        <ArrowLeft size={16} aria-hidden="true" /> Volver a docentes
      </Link>
      <PageHeader
        title={teacherName}
        description={headerDescription}
        action={isDemo ? <Badge>Docente de demostración</Badge> : undefined}
      />
      <Card className="p-5 sm:p-6">
        <dl aria-label="Resumen de participación" className="grid gap-5 sm:grid-cols-3">
          {[
            ['Asesorías', asesoriasCount],
            ['Como jurado', juradoCount],
            ['Expedientes asociados', expedientesCount],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-2 text-2xl font-semibold text-brand">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-xs leading-5 text-muted">
          Las participaciones corresponden a designaciones vigentes (asesor o jurado) registradas en expedientes. No incluye sorteos, bitácora de auditoría ni asignaciones sustituidas.
        </p>
      </Card>
      <Card className="p-5 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            label="Participación"
            value={role}
            onChange={(event) => {
              setRole(event.target.value)
              setPage(1)
            }}
          >
            <option value="">Todas las participaciones</option>
            <option>Asesor</option>
            <option>Jurado</option>
          </SelectField>
          <SelectField
            label="Año de resolución"
            value={year}
            onChange={(event) => {
              setYear(event.target.value)
              setPage(1)
            }}
          >
            <option value="">Todos los años</option>
            {[...new Set(activeHistory.flatMap((item) => item.resolution ? [item.resolution.date.slice(0, 4)] : []))]
              .sort()
              .reverse()
              .map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
          </SelectField>
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            variant="ghost"
            onClick={() => {
              setRole('')
              setYear('')
              setPage(1)
            }}
          >
            Limpiar filtros
          </Button>
        </div>
      </Card>
      <Card className="min-w-0 overflow-hidden">
        <h2 id="teacher-history-title" className="p-5 text-lg font-semibold">Historial de participación</h2>
        {results.length ? (
          <div role="region" aria-labelledby="teacher-history-title" tabIndex={0} className="overflow-x-auto">
            <table className="w-full min-w-200 text-left text-sm">
              <caption className="sr-only">Asesorías y jurados del docente</caption>
              <thead className="border-y border-outline bg-brand-soft/30 text-xs text-muted">
                <tr>
                  {['Expediente / graduando', 'Trabajo / escuela', 'Participación', 'Resolución', 'Estado'].map((label) => (
                    <th scope="col" key={label} className="px-5 py-3 font-medium">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {results.slice((currentPage - 1) * 6, currentPage * 6).map(({ record, role: cargo, resolution }) => (
                  <tr key={`${record.id}-${cargo}`} className="align-top">
                    <th scope="row" className="px-5 py-4 font-normal">
                      <Link to={`/expedientes/${encodeURIComponent(record.id)}?seccion=asignaciones`} className="font-semibold text-brand hover:underline">
                        {record.id}
                      </Link>
                      <p className="mt-2">{record.graduate}</p>
                    </th>
                    <td className="max-w-80 px-5 py-4">
                      <p className="break-words">{record.research}</p>
                      <p className="mt-2 text-xs text-muted">{record.school}</p>
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={cargo.toLowerCase().includes('asesor') ? 'info' : 'neutral'}>
                        {participationRole(cargo)}
                      </Badge>
                    </td>
                    <td className="px-5 py-4">
                      {resolution ? (
                        <>
                          <Link to={`/expedientes/${encodeURIComponent(record.id)}?seccion=resoluciones`} className="break-words font-medium text-brand underline">
                            {resolution.number}
                          </Link>
                          <p className="mt-2 text-xs text-muted">{formatDate(resolution.date)}</p>
                        </>
                      ) : (
                        'Sin resolución registrada'
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={statusTone[record.status]}>{record.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={UsersRound}
            title={activeHistory.length ? 'Sin participaciones para estos filtros' : 'Sin participaciones registradas'}
            description={activeHistory.length ? 'Cambia el rol o el año seleccionado.' : 'Las asesorías y designaciones de jurado aparecerán al registrarlas en un expediente.'}
            action={!activeHistory.length ? (
              <Link to="/expedientes" className="text-sm font-medium text-brand underline">Consultar expedientes</Link>
            ) : undefined}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline p-5">
          <p role="status" className="text-xs text-muted">
            {results.length} participaciones · Página {currentPage} de {totalPages}
          </p>
          <nav aria-label="Páginas del historial" className="flex gap-2">
            <Button variant="secondary" disabled={currentPage === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Anterior
            </Button>
            <Button variant="secondary" disabled={currentPage === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
              Siguiente
            </Button>
          </nav>
        </div>
      </Card>
    </div>
  )
}
