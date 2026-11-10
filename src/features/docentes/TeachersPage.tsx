import { useState } from 'react'
import { Link } from 'react-router'
import { UsersRound, ArrowRight } from 'lucide-react'
import { Card } from '../../shared/ui/Card'
import { PageHeader } from '../../shared/ui/PageHeader'
import { InputField } from '../../shared/ui/InputField'
import { Button } from '../../shared/ui/Button'
import { EmptyState } from '../../shared/ui/EmptyState'
import { normalizeSearch } from '../dashboard/dashboard-model'
import { useDossiers } from '../expedientes/dossier-context'
import { mockTeachers } from './docentes.mock'
import { teacherHistory } from './teacher-history'
import { useTeachersCatalog } from './api/use-teachers-page'
import type { TeacherHistoryItem } from './teacher-history'

function countAsesorias(history: TeacherHistoryItem[]) {
  return history.filter((item) => item.participation.toLowerCase().includes('asesor')).length
}

function countJurado(history: TeacherHistoryItem[]) {
  return history.filter((item) => !item.participation.toLowerCase().includes('asesor')).length
}

export function TeachersPage() {
  const { records, syncStatus } = useDossiers()
  const isDemo = syncStatus === 'local'
  const [query, setQuery] = useState('')
  const { teachers, loading, error, reload } = useTeachersCatalog(!isDemo)

  const allTeachers = isDemo
    ? mockTeachers
    : teachers.map((t) => ({ ...t, name: t.fullName, id: String(t.id) }))

  const filteredTeachers = allTeachers.filter((teacher) => {
    const searchTerm = normalizeSearch(query)
    if (!searchTerm) return true
    const teacherName = normalizeSearch(teacher.name)
    const teacherId = normalizeSearch(teacher.id)
    const docNumber = 'documentNumber' in teacher && typeof teacher.documentNumber === 'string'
      ? normalizeSearch(teacher.documentNumber)
      : ''
    const email = 'email' in teacher && typeof teacher.email === 'string'
      ? normalizeSearch(teacher.email)
      : ''
    return teacherName.includes(searchTerm) || teacherId.includes(searchTerm) || docNumber.includes(searchTerm) || email.includes(searchTerm)
  })

  return (
    <div className="space-y-6">
      <PageHeader title="Docentes" description="Consulta de asesorías y participaciones como jurado." />
      <Card className="p-5 sm:p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <InputField
            label="Buscar docente"
            type="search"
            placeholder="Nombre o codigo del docente..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-xs text-muted">{filteredTeachers.length} docentes encontrados</p>
          <Button variant="ghost" onClick={() => setQuery('')}>Limpiar filtros</Button>
        </div>
      </Card>

      {loading && (
        <Card>
          <p className="text-center py-8">Cargando docentes...</p>
        </Card>
      )}

      {error && (
        <Card className="p-5 sm:p-6">
          <div role="alert" className="space-y-3">
            <p className="text-sm font-medium text-danger">{error}</p>
            <Button variant="secondary" onClick={reload}>Reintentar</Button>
          </div>
        </Card>
      )}

      {!loading && !error && (
        filteredTeachers.length > 0 ? (
          <ul className="grid gap-5 md:grid-cols-2">
            {filteredTeachers.map((teacher) => {
              const history = isDemo ? teacherHistory(records, String(teacher.id)) : []
              return (
                <li key={teacher.id}>
                  <Card className="h-full p-5 sm:p-6">
                    <div className="flex items-start gap-3">
                      <span className="rounded-lg bg-brand-soft p-3 text-brand">
                        <UsersRound size={22} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs text-muted">{teacher.id}</p>
                        <h2 className="mt-1 text-lg font-semibold">{teacher.name}</h2>
                        <p className="mt-1 text-sm text-muted">{isDemo ? (teacher as typeof mockTeachers[0]).school : ''}</p>
                      </div>
                    </div>
                    <dl className="my-5 grid grid-cols-2 gap-4 rounded-lg bg-canvas p-4">
                      <div>
                        <dt className="text-xs text-muted">Asesorías</dt>
                        <dd className="mt-1 text-xl font-semibold">{countAsesorias(history)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Como jurado</dt>
                        <dd className="mt-1 text-xl font-semibold">{countJurado(history)}</dd>
                      </div>
                    </dl>
                    <Link
                      to={`/docentes/${teacher.id}`}
                      aria-label={`Ver historial de ${teacher.name}`}
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline"
                    >
                      Ver historial
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </Card>
                </li>
              )
            })}
          </ul>
        ) : (
          <Card>
            <EmptyState
              icon={UsersRound}
              title="No se encontraron docentes"
              description="Prueba otro nombre o codigo."
            />
          </Card>
        )
      )}

      {!isDemo && !loading && !error && (
        <p className="text-xs text-muted text-center">Datos del servidor real.</p>
      )}
    </div>
  )
}
