import { useState } from 'react'
import { ArrowLeft, Check, RotateCw } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { createResearchWork } from '../api/research-works-service'
import { mapFormToResearchWorkRequest } from '../api/expedient-mappers'
import { mapApiErrorToFormErrors } from '../form-validation'
import type { ExpedientCreationState } from './ExpedientForm'

export function CreatedExpedientNotice({ result }: { result: ExpedientCreationState }) {
  const navigate = useNavigate()
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState('')

  async function retryResearchWork() {
    if (!result.pendingResearchWork) return
    setRetrying(true)
    setRetryError('')
    try {
      await createResearchWork(mapFormToResearchWorkRequest(
        result.pendingResearchWork.title,
        result.expedientId,
        result.pendingResearchWork.modalityName
      ))
      navigate(`/expedientes/${result.expedientId}/editar`, {
        replace: true,
        state: { saved: true, expedientId: result.expedientId, number: result.number },
      })
    } catch (error) {
      if (error instanceof NetworkError) {
        setRetryError('No se pudo conectar con el servidor. El expediente está guardado; vuelve a intentar solo el título.')
      } else if (error instanceof ApiError) {
        setRetryError(mapApiErrorToFormErrors(error).summaryError
          ?? 'El expediente está guardado, pero el título no se pudo guardar. Intenta nuevamente.')
      } else {
        setRetryError('El expediente está guardado, pero el título no se pudo guardar. Intenta nuevamente.')
      }
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/expedientes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />Volver al listado
      </Link>
      <PageHeader
        title="Expediente registrado"
        description="El registro se guardó en el sistema institucional."
      />
      <p role="status" className="flex items-start gap-3 rounded-lg border border-success/30 bg-success-soft p-4 text-sm text-success">
        <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>Expediente {result.number} creado correctamente. ID del sistema: {result.expedientId}.</span>
      </p>
      {result.resolutionError && <p role="alert" className="rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm text-warning">{result.resolutionError}</p>}
      {result.pendingResearchWork && (
        <Card className="space-y-4 border-warning/40 p-5 sm:p-6">
          <div>
            <h2 className="font-semibold">Título pendiente de guardar</h2>
            <p className="mt-1 text-sm text-muted">El expediente ya está creado. Puedes reintentar solo el título del trabajo de investigación.</p>
          </div>
          <p role="alert" className="rounded-lg bg-warning-soft p-3 text-sm text-warning">
            {retryError || result.researchError || 'No se pudo guardar el título. Intenta nuevamente.'}
          </p>
          <p className="rounded-lg bg-canvas p-3 text-sm leading-6">{result.pendingResearchWork.title}</p>
          <Button onClick={retryResearchWork} disabled={retrying} aria-busy={retrying}>
            <RotateCw size={16} aria-hidden="true" />{retrying ? 'Guardando título…' : 'Reintentar solo el título'}
          </Button>
        </Card>
      )}
    </div>
  )
}
