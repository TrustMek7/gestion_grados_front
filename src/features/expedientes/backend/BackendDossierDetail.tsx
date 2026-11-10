import { ArrowLeft, Pencil } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { useExpedientDetail } from '../hooks/use-expedient-detail'
import type { ExpedientDetail, ExpedientSummary } from '../api/api-types'
import { useAuth } from '../../auth/auth-context'
import { canManageExpedients } from '../../auth/roles'
import { useDossiers } from '../dossier-context'
import type { Dossier } from '../types'
import { BackendAssignmentSection } from '../academic/BackendAssignmentSection'
import { BackendDrawSection } from '../academic/BackendDrawSection'
import { BackendDetailNav } from './BackendDetailNav'
import { BackendGeneralSection } from './BackendGeneralSection'
import { BackendStatusSection } from './BackendStatusSection'
import { BackendSectionPlaceholder } from './BackendSectionPlaceholder'
import { BackendResolutionsSection } from './BackendResolutionsSection'
import { BackendDefenseSection } from './BackendDefenseSection'
import { isBackendSection } from './backend-sections'

export function BackendDossierDetail({ backendId, record }: { backendId: number; record: Dossier }) {
  const { detail, loading, error, reload, setDetail } = useExpedientDetail(backendId)
  const { retrySync } = useDossiers()
  const { state: auth } = useAuth()
  const canManage = auth.status === 'authenticated' && canManageExpedients(auth.user?.role)
  const [params] = useSearchParams()
  const { state } = useLocation()
  const requestedSection = params.get('seccion')
  const section = isBackendSection(requestedSection) ? requestedSection : 'general'
  const listSearch = (state as { listSearch?: string } | null)?.listSearch ?? ''
  const handleSaved = (saved: ExpedientDetail) => {
    setDetail(saved)
    retrySync()
  }
  const handleStatusUpdated = (summary: ExpedientSummary) => {
    setDetail((current) => current ? { ...current, summary } : current)
    retrySync()
  }

  return (
    <div className="space-y-6">
      <Link to={`/expedientes${listSearch}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand">
        <ArrowLeft size={16} aria-hidden="true" />
        Volver a expedientes
      </Link>
      <PageHeader
        title={record.id}
        description="Detalle del expediente registrado en el servidor."
        action={canManage ? <Link to={`/expedientes/${backendId}/editar`} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"><Pencil size={16} aria-hidden="true" />Editar datos básicos</Link> : undefined}
      />
      <BackendDetailNav section={section} />
      {loading && <Card className="p-5"><p role="status" className="text-sm text-muted">Cargando detalle del expediente…</p></Card>}
      {error && (
        <Card className="p-5">
          <p role="alert" className="text-sm text-danger">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>Reintentar</Button>
        </Card>
      )}
      {detail && section === 'general' && <BackendStatusSection record={record} summary={detail.summary} canManage={canManage} onUpdated={handleStatusUpdated} />}
      {detail && section === 'general' && <BackendGeneralSection summary={detail.summary} />}
      {detail && section === 'asignaciones' && (
        <BackendAssignmentSection backendId={backendId} detail={detail} canManage={canManage} onSaved={handleSaved} />
      )}
      {detail && section === 'resoluciones' && (
        <BackendResolutionsSection
          backendId={backendId}
          detail={detail}
          canManage={canManage}
          onSaved={handleSaved}
        />
      )}
      {detail && section === 'sorteos' && (
        <BackendDrawSection
          backendId={backendId}
          detail={detail}
          canManage={canManage}
          onSaved={handleSaved}
        />
      )}
      {detail && section === 'sustentacion' && <BackendDefenseSection backendId={backendId} detail={detail} canManage={canManage} onSaved={handleSaved} />}
      {detail && section !== 'general' && section !== 'asignaciones' && section !== 'resoluciones' && section !== 'sorteos' && section !== 'sustentacion' && <BackendSectionPlaceholder />}
    </div>
  )
}
