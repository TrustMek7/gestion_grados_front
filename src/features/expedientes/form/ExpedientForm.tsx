import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { listGraduates, createGraduate } from '../api/graduates-service'
import type { GraduateResponse } from '../api/api-types'
import { createExpedient } from '../api/expedients-service'
import { createResearchWork } from '../api/research-works-service'
import {
  mapFormToExpedientRequest,
  mapFormToGraduateRequest,
  mapFormToResearchWorkRequest,
} from '../api/expedient-mappers'
import { useCatalogs } from '../hooks/use-catalogs'
import { mapApiErrorToFormErrors, validateExpedientForm } from '../form-validation'
import type { FormFieldErrors } from '../form-validation'
import { today } from '../dossier-model'
import { useDossiers } from '../dossier-context'
import { ExpedientDataSection } from './ExpedientDataSection'
import { GraduateSection } from './GraduateSection'
import type { ExpedientDraft } from './form-types'

export interface PendingResearchWork {
  title: string
  modalityName: string | null
}

export interface ExpedientCreationState {
  saved: true
  expedientId: number
  number: string
  pendingResearchWork?: PendingResearchWork
  researchError?: string
}

const initialDraft: ExpedientDraft = {
  number: '',
  startDate: today(),
  graduateId: '',
  modalityId: '',
  statusId: '',
  graduateMode: 'existing',
  documentNumber: '',
  firstNames: '',
  lastNames: '',
  schoolId: '',
  academicProgram: '',
  researchTitle: '',
}

function requestErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor. Intenta nuevamente.'
  if (error instanceof ApiError) return mapApiErrorToFormErrors(error).summaryError ?? ''
  return 'No se pudo guardar el expediente. Revisa la información e intenta nuevamente.'
}

export function ExpedientForm() {
  const navigate = useNavigate()
  const { retrySync } = useDossiers()
  const errorSummary = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState(initialDraft)
  const [errors, setErrors] = useState<FormFieldErrors>({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [graduates, setGraduates] = useState<GraduateResponse[]>([])
  const [graduatesLoading, setGraduatesLoading] = useState(true)
  const [graduatesError, setGraduatesError] = useState<string | null>(null)
  const [graduateQuery, setGraduateQuery] = useState('')
  const [graduateReload, setGraduateReload] = useState(0)
  const catalogs = useCatalogs()

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    void listGraduates(signal).then((result) => {
      if (!signal.aborted) {
        setGraduates(result)
        setGraduatesError(null)
        setGraduatesLoading(false)
      }
    }).catch((error: unknown) => {
      if (!signal.aborted && !(typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError')) {
        setGraduatesError(requestErrorMessage(error) || 'No se pudieron cargar los egresados. Intenta nuevamente.')
        setGraduatesLoading(false)
      }
    })
    return () => controller.abort()
  }, [graduateReload])

  function update<K extends keyof ExpedientDraft>(key: K, value: ExpedientDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[key as keyof FormFieldErrors]
      return next
    })
    setServerError('')
  }

  function retryGraduates() {
    setGraduatesLoading(true)
    setGraduatesError(null)
    setGraduateReload((count) => count + 1)
  }

  function focusErrorSummary() {
    requestAnimationFrame(() => errorSummary.current?.focus())
  }

  function showApiError(error: unknown) {
    if (error instanceof ApiError) {
      const mapped = mapApiErrorToFormErrors(error)
      setErrors(mapped.fieldErrors)
      setServerError(mapped.summaryError ?? '')
      return
    }
    setServerError(requestErrorMessage(error))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError('')
    const validationErrors = validateExpedientForm({ ...draft, existingResearchTitle: null })
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      focusErrorSummary()
      return
    }

    setSubmitting(true)
    let newlyCreatedGraduate: GraduateResponse | null = null
    try {
      let graduateId: number
      if (draft.graduateMode === 'new') {
        newlyCreatedGraduate = await createGraduate(mapFormToGraduateRequest(draft))
        graduateId = newlyCreatedGraduate.id
      } else {
        graduateId = Number(draft.graduateId)
      }

      const modalityName = catalogs.modalities.find((item) => item.id === Number(draft.modalityId))?.name ?? null
      let createdExpedient
      try {
        createdExpedient = await createExpedient(mapFormToExpedientRequest(draft, graduateId))
      } catch (error) {
        if (newlyCreatedGraduate) {
          const createdGraduate = newlyCreatedGraduate
          setGraduates((current) => [createdGraduate, ...current.filter((item) => item.id !== createdGraduate.id)])
          setDraft((current) => ({ ...current, graduateMode: 'existing', graduateId: String(createdGraduate.id) }))
          if (error instanceof ApiError) {
            const mapped = mapApiErrorToFormErrors(error)
            setErrors(mapped.fieldErrors)
          }
          setServerError('El egresado se registró, pero el expediente no se creó. Quedó seleccionado para que puedas reintentar sin duplicarlo.')
          focusErrorSummary()
          return
        }
        throw error
      }
      const completionState: ExpedientCreationState = {
        saved: true,
        expedientId: createdExpedient.id,
        number: createdExpedient.number,
      }

      if (draft.researchTitle.trim()) {
        try {
          await createResearchWork(mapFormToResearchWorkRequest(draft.researchTitle, createdExpedient.id, modalityName))
        } catch (error) {
          retrySync()
          navigate(`/expedientes/${createdExpedient.id}/editar`, { replace: true, state: {
            ...completionState,
            pendingResearchWork: { title: draft.researchTitle.trim(), modalityName },
            researchError: requestErrorMessage(error) || 'No se pudo guardar el título. Puedes reintentar solo este dato.',
          } })
          return
        }
      }

      retrySync()
      navigate(`/expedientes/${createdExpedient.id}/editar`, { replace: true, state: completionState })
    } catch (error) {
      showApiError(error)
      focusErrorSummary()
    } finally {
      setSubmitting(false)
    }
  }

  const fieldErrorList = Object.entries(errors).map(([key, message]) => `${key}: ${message}`)
  const hasErrors = fieldErrorList.length > 0 || Boolean(serverError)
  const graduateBlocked = draft.graduateMode === 'existing' && (graduatesLoading || Boolean(graduatesError))
  const submitDisabled = submitting || catalogs.loading || Boolean(catalogs.error) || graduateBlocked

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/expedientes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />Volver al listado
      </Link>
      <PageHeader
        title="Nuevo expediente"
        description="Registra el trámite y vincúlalo con los datos del graduando. Los campos se validan con el catálogo institucional."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-outline bg-white px-4 py-3">
        <span className="text-xs font-semibold tracking-wide text-brand uppercase">Registro institucional</span>
        <span className="text-xs text-muted">Los campos marcados con * son obligatorios</span>
      </div>

      {catalogs.loading && <p role="status" className="rounded-lg bg-canvas px-4 py-3 text-sm text-muted">Cargando catálogos institucionales…</p>}
      {catalogs.error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
          <span>{catalogs.error}</span>
          <Button variant="secondary" onClick={catalogs.reload}>Reintentar catálogos</Button>
        </div>
      )}

      {hasErrors && (
        <div ref={errorSummary} tabIndex={-1} role="alert" className="rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger focus:outline-2 focus:outline-offset-2 focus:outline-danger">
          <p className="font-semibold">Revisa los datos antes de continuar</p>
          {serverError && <p className="mt-1">{serverError}</p>}
          {fieldErrorList.length > 0 && <ul className="mt-2 list-inside list-disc">{fieldErrorList.map((message) => <li key={message}>{message}</li>)}</ul>}
        </div>
      )}

      <form noValidate onSubmit={submit} className="space-y-5">
        <ExpedientDataSection
          values={draft}
          errors={errors}
          update={update}
          disabled={catalogs.loading || Boolean(catalogs.error) || submitting}
          modalities={catalogs.modalities}
          statuses={catalogs.statuses}
        />
        <GraduateSection
          values={draft}
          errors={errors}
          update={update}
          disabled={submitting || catalogs.loading || Boolean(catalogs.error)}
          schools={catalogs.schools}
          graduates={graduates}
          graduatesLoading={graduatesLoading}
          graduatesError={graduatesError}
          graduateQuery={graduateQuery}
          onGraduateQueryChange={setGraduateQuery}
          onRetryGraduates={retryGraduates}
        />
        <Card className="overflow-hidden">
          <div className="border-b border-outline bg-brand-soft/30 px-5 py-4 sm:px-6">
            <h2 className="text-base font-semibold">Título del trabajo de investigación</h2>
            <p className="mt-0.5 text-xs text-muted">Opcional. Se registra como parte del expediente cuando lo ingresas.</p>
          </div>
          <div className="p-5 sm:p-6">
            <label htmlFor="research-title" className="mb-1.5 block text-xs font-medium text-muted">Título de tesis o artículo (opcional)</label>
            <textarea
              id="research-title"
              value={draft.researchTitle}
              onChange={(event) => update('researchTitle', event.target.value)}
              rows={4}
              aria-invalid={Boolean(errors.researchTitle)}
              aria-describedby={errors.researchTitle ? 'research-title-error' : 'research-title-hint'}
              className={`w-full resize-y rounded-lg border bg-white px-3 py-2.5 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${errors.researchTitle ? 'border-danger' : 'border-outline'}`}
              disabled={submitting}
            />
            <p id="research-title-hint" className="mt-1.5 text-xs text-muted">El tipo de trabajo se asociará a la modalidad elegida.</p>
            {errors.researchTitle && <p id="research-title-error" className="mt-1.5 text-xs text-danger">{errors.researchTitle}</p>}
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-outline pt-4">
          <Link to="/expedientes" className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium text-muted hover:bg-brand-soft/40">Cancelar</Link>
          <Button type="submit" disabled={submitDisabled} aria-busy={submitting}>
            <Save size={17} aria-hidden="true" />{submitting ? 'Guardando…' : 'Crear expediente'}
          </Button>
        </div>
      </form>
    </div>
  )
}
