import { useEffect, useState } from 'react'
import { ArrowLeft, RotateCw } from 'lucide-react'
import { Link } from 'react-router'
import { ApiError, catalogsApi, expedientsApi } from '../../services/api'
import type { BackendExpedientDetail } from '../../services/api'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PageHeader } from '../../shared/ui/PageHeader'
import { formatDate } from '../dashboard/dashboard-model'
import { useDossiers } from './dossier-context'
import { BackendAcademicEditor, BackendStatusEditor } from './BackendAcademicEditor'
import type { Dossier } from './types'

function Datum({ label, value }: { label: string; value: string | null | undefined }) {
  return <div className="min-w-0"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1.5 break-words text-sm font-medium">{value || 'Sin registrar'}</dd></div>
}

function errorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 404) return 'El expediente ya no está disponible en el servidor.'
    return error.message
  }
  if (error instanceof TypeError) return 'No se pudo conectar con el servidor para cargar el detalle.'
  return 'No se pudo cargar el detalle del expediente.'
}

function dateLabel(value: string | null | undefined) {
  return value ? formatDate(value) : 'Sin fecha'
}

export function BackendDossierDetail({ backendId, record, listSearch }: { backendId: number; record: Dossier; listSearch: string }) {
  const { retrySync } = useDossiers()
  const [detail, setDetail] = useState<BackendExpedientDetail | null>(null)
  const [statuses, setStatuses] = useState<Array<{ id: number; name: string; active?: boolean }>>([])
  const [statusError, setStatusError] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void catalogsApi.getStatuses().then((items) => {
      if (active) {
        setStatuses(items.filter((item) => item.active !== false))
        setStatusError('')
      }
    }).catch((cause: unknown) => {
      if (active) setStatusError(errorMessage(cause))
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void expedientsApi.detail(backendId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setDetail(result)
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(errorMessage(cause))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [backendId, attempt])

  const editPath = `/expedientes/${backendId}/editar`

  return (
    <div className="space-y-6">
      <Link to={`/expedientes${listSearch}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
        <ArrowLeft size={16} aria-hidden="true" />Volver a expedientes
      </Link>
      <PageHeader
        title={record.id}
        description="Detalle consultado desde el servidor."
        action={<Link to={editPath} className="inline-flex min-h-11 items-center rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">Editar datos básicos</Link>}
      />

      {loading && <p role="status" className="rounded-lg bg-canvas p-4 text-sm text-muted">Cargando detalle del servidor…</p>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft p-4 text-sm text-warning"><span>{error}</span><Button variant="secondary" onClick={() => { setError(''); setDetail(null); setLoading(true); setAttempt((value) => value + 1) }}><RotateCw size={16} aria-hidden="true" />Reintentar</Button></div>}

      {detail && <>
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline pb-4">
            <div><p className="text-xs text-muted">Graduando</p><h2 className="mt-1 text-xl font-semibold">{detail.summary.graduateName || 'Sin registrar'}</h2></div>
            <Badge>{detail.summary.statusName || 'Sin estado'}</Badge>
          </div>
          <dl className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Datum label="Documento" value={detail.summary.documentNumber} />
            <Datum label="Escuela" value={detail.summary.schoolName} />
            <Datum label="Programa académico" value={detail.summary.academicProgram} />
            <Datum label="Fecha de inicio" value={dateLabel(detail.summary.startDate)} />
            <Datum label="Modalidad" value={detail.summary.modalityName} />
            <Datum label="Trabajo de investigación" value={detail.summary.researchTitle} />
            <Datum label="Creado por" value={detail.summary.createdByName} />
            <Datum label="Actualizado por" value={detail.summary.updatedByName} />
          </dl>
        </Card>

        {statusError && <p role="alert" className="rounded-lg bg-warning-soft p-4 text-sm text-warning">No se pudo cargar el catálogo de estados. {statusError}</p>}
        <BackendStatusEditor
          key={`${backendId}-${detail.summary.statusId}`}
          expedientId={backendId}
          statusId={detail.summary.statusId}
          statuses={statuses}
          onSaved={(status) => {
            setDetail((current) => current ? { ...current, summary: { ...current.summary, statusId: status.id, statusName: status.name } } : current)
            retrySync()
          }}
        />
        <BackendAcademicEditor
          key={`${backendId}-${detail.resolutions.map((item) => item.id).join(',')}-${detail.jury.map((item) => item.id).join(',')}`}
          expedientId={backendId}
          detail={detail}
          onSaved={(saved) => {
            setDetail(saved)
            retrySync()
          }}
        />
      </>}

      {!loading && !error && !detail && <Card><EmptyState icon={RotateCw} title="Detalle no disponible" description="El servidor no devolvió información del expediente." action={<Button variant="secondary" onClick={() => { setLoading(true); setAttempt((value) => value + 1) }}>Reintentar</Button>} /></Card>}
    </div>
  )
}
