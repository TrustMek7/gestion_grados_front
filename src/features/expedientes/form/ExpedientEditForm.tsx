import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, RotateCw, Save } from 'lucide-react'
import { Link } from 'react-router'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { EmptyState } from '../../../shared/ui/EmptyState'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { getExpedientById, updateExpedient } from '../api/expedients-service'
import { getGraduateById, updateGraduate } from '../api/graduates-service'
import { createResearchWork, listResearchWorks, updateResearchWork } from '../api/research-works-service'
import type { ExpedientResponse, GraduateResponse, ResearchWorkResponse } from '../api/api-types'
import {
  mapExpedientResponseToForm,
  mapFormToExpedientUpdateRequest,
  mapFormToGraduateRequest,
  mapFormToResearchWorkRequest,
  mapGraduateResponseToForm,
} from '../api/expedient-mappers'
import { useCatalogs } from '../hooks/use-catalogs'
import { mapApiErrorToFormErrors, validateExpedientForm } from '../form-validation'
import type { FormFieldErrors } from '../form-validation'
import { ExpedientDataSection } from './ExpedientDataSection'
import { GraduateSection } from './GraduateSection'
import type { ExpedientDraft } from './form-types'
import type { ExpedientCreationState } from './ExpedientForm'
import { useDossiers } from '../dossier-context'

interface EditSnapshot {
  expedient: ExpedientResponse
  graduate: GraduateResponse
  researchWork: ResearchWorkResponse | null
}

function draftFromSnapshot(snapshot: EditSnapshot): ExpedientDraft {
  return {
    ...mapExpedientResponseToForm(snapshot.expedient),
    ...mapGraduateResponseToForm(snapshot.graduate),
    graduateMode: 'new',
    researchTitle: snapshot.researchWork?.title ?? '',
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor. Intenta nuevamente.'
  if (error instanceof ApiError) {
    return mapApiErrorToFormErrors(error).summaryError
      ?? 'El servidor rechazó algunos datos. Revisa los campos señalados.'
  }
  return 'No se pudieron guardar los cambios. Intenta nuevamente.'
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

function sameValues<T>(left: T, right: T): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function ExpedientEditForm({ id, creationNotice }: { id: number; creationNotice?: ExpedientCreationState }) {
  const { retrySync } = useDossiers()
  const errorSummary = useRef<HTMLDivElement>(null)
  const [snapshot, setSnapshot] = useState<EditSnapshot | null>(null)
  const [draft, setDraft] = useState<ExpedientDraft | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [errors, setErrors] = useState<FormFieldErrors>({})
  const [serverError, setServerError] = useState('')
  const [successMessage, setSuccessMessage] = useState(() => creationNotice
    ? `Expediente ${creationNotice.number} creado correctamente. ID del sistema: ${creationNotice.expedientId}.`
    : '')
  const [submitting, setSubmitting] = useState(false)
  const catalogs = useCatalogs()

  function retryLoad() {
    setLoading(true)
    setLoadError(null)
    setReloadCount((count) => count + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    void (async () => {
      try {
        const expedient = await getExpedientById(id, signal)
        const [graduate, researchWorks] = await Promise.all([
          getGraduateById(expedient.graduateId, signal),
          listResearchWorks(signal),
        ])
        if (signal.aborted) return
        const nextSnapshot: EditSnapshot = {
          expedient,
          graduate,
          researchWork: researchWorks.find((work) => work.expedientId === id) ?? null,
        }
        setSnapshot(nextSnapshot)
        setDraft(draftFromSnapshot(nextSnapshot))
      } catch (error) {
        if (!signal.aborted) setLoadError(error)
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    })()

    return () => controller.abort()
  }, [id, reloadCount])

  const catalogsLoading = catalogs.loading || Boolean(catalogs.error)
  const isDirty = Boolean(snapshot && draft && !sameValues(draft, draftFromSnapshot(snapshot)))

  useEffect(() => {
    if (!isDirty) return
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [isDirty])

  function update<K extends keyof ExpedientDraft>(key: K, value: ExpedientDraft[K]) {
    setDraft((current) => current ? { ...current, [key]: value } : current)
    setErrors((current) => {
      const next = { ...current }
      delete next[key as keyof FormFieldErrors]
      return next
    })
    setServerError('')
    setSuccessMessage('')
  }

  function focusErrorSummary() {
    requestAnimationFrame(() => errorSummary.current?.focus())
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || !snapshot) return

    setServerError('')
    setSuccessMessage('')
    const validationErrors = validateExpedientForm({
      ...draft,
      existingResearchTitle: snapshot.researchWork?.title ?? null,
    })
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      focusErrorSummary()
      return
    }

    const expedientRequest = mapFormToExpedientUpdateRequest(draft, snapshot.expedient)
    const expedientChanged = !sameValues(expedientRequest, {
      number: snapshot.expedient.number,
      startDate: snapshot.expedient.startDate,
      graduateId: snapshot.expedient.graduateId,
      modalityId: snapshot.expedient.modalityId,
      statusId: snapshot.expedient.statusId,
      createdById: snapshot.expedient.createdById,
      updatedById: snapshot.expedient.updatedById,
    })
    const graduateRequest = mapFormToGraduateRequest(draft)
    const originalGraduateRequest = mapFormToGraduateRequest(mapGraduateResponseToForm(snapshot.graduate))
    const graduateChanged = !sameValues(graduateRequest, originalGraduateRequest)
    const selectedModality = catalogs.modalities.find((item) => item.id === Number(draft.modalityId))
    const researchRequest = mapFormToResearchWorkRequest(
      draft.researchTitle,
      id,
      selectedModality?.name ?? snapshot.researchWork?.workType ?? null
    )
    const researchChanged = snapshot.researchWork
      ? !sameValues(researchRequest, {
        expedientId: snapshot.researchWork.expedientId,
        workType: snapshot.researchWork.workType,
        title: snapshot.researchWork.title,
      })
      : Boolean(draft.researchTitle.trim())

    const changedOperations = [
      ...(expedientChanged ? ['el expediente'] : []),
      ...(graduateChanged ? ['los datos del graduando'] : []),
      ...(researchChanged ? ['el título del trabajo'] : []),
    ]
    if (!changedOperations.length) {
      setSuccessMessage('No hay cambios pendientes por guardar.')
      return
    }

    setSubmitting(true)
    let currentSnapshot = snapshot
    const saved: string[] = []
    const operations: Array<{ label: string; run: () => Promise<void> }> = []

    if (expedientChanged) operations.push({
      label: 'el expediente',
      run: async () => {
        const updated = await updateExpedient(id, mapFormToExpedientUpdateRequest(draft, currentSnapshot.expedient))
        currentSnapshot = { ...currentSnapshot, expedient: updated }
      },
    })
    if (graduateChanged) operations.push({
      label: 'los datos del graduando',
      run: async () => {
        const updated = await updateGraduate(currentSnapshot.graduate.id, graduateRequest)
        currentSnapshot = { ...currentSnapshot, graduate: updated }
      },
    })
    if (researchChanged) operations.push({
      label: 'el título del trabajo',
      run: async () => {
        const updated = currentSnapshot.researchWork
          ? await updateResearchWork(currentSnapshot.researchWork.id, researchRequest)
          : await createResearchWork(researchRequest)
        currentSnapshot = { ...currentSnapshot, researchWork: updated }
      },
    })

    try {
      for (let index = 0; index < operations.length; index += 1) {
        const operation = operations[index]
        try {
          await operation.run()
          saved.push(operation.label)
          setSnapshot(currentSnapshot)
        } catch (error) {
          if (saved.length) retrySync()
          if (error instanceof ApiError) setErrors(mapApiErrorToFormErrors(error).fieldErrors)
          const pending = operations.slice(index).map((item) => item.label)
          const savedText = saved.length ? `${saved.length > 1 ? 'Se guardaron' : 'Se guardó'} ${saved.join(', ')}. ` : 'No se guardaron cambios. '
          const pendingText = `Pendiente${pending.length > 1 ? 's' : ''}: ${pending.join(', ')}.`
          setServerError(`${savedText}Falló ${operation.label}: ${errorMessage(error)} ${pendingText}`)
          focusErrorSummary()
          return
        }
      }
      setSnapshot(currentSnapshot)
      setDraft(draftFromSnapshot(currentSnapshot))
      setSuccessMessage('Cambios guardados correctamente.')
      retrySync()
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <p role="status" aria-live="polite" className="rounded-lg bg-canvas px-4 py-3 text-sm text-muted">Cargando expediente, graduando y trabajo de investigación…</p>
  }

  if (loadError || !snapshot || !draft) {
    const notFound = isNotFound(loadError)
    return (
      <Card>
        <EmptyState
          icon={RotateCw}
          title={notFound ? 'Expediente no encontrado' : 'No se pudo cargar el expediente'}
          description={notFound ? 'Verifica el número del expediente o vuelve al listado.' : errorMessage(loadError)}
          action={notFound
            ? <Link to="/expedientes" className="text-sm font-medium text-brand underline">Volver al listado</Link>
            : <Button variant="secondary" onClick={retryLoad}>Reintentar</Button>}
        />
      </Card>
    )
  }

  const fieldErrorList = Object.entries(errors).map(([field, message]) => `${field}: ${message}`)
  const hasErrors = Boolean(serverError) || fieldErrorList.length > 0

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/expedientes" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />Volver al listado
      </Link>
      <PageHeader title={`Editar expediente ${snapshot.expedient.number}`} description="Actualiza los datos del trámite, del graduando o del trabajo de investigación." />

      {catalogs.loading && <p role="status" className="rounded-lg bg-canvas px-4 py-3 text-sm text-muted">Cargando catálogos institucionales…</p>}
      {catalogs.error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger"><span>{catalogs.error}</span><Button variant="secondary" onClick={catalogs.reload}>Reintentar catálogos</Button></div>}
      {hasErrors && <div ref={errorSummary} tabIndex={-1} role="alert" className="rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger focus:outline-2 focus:outline-offset-2 focus:outline-danger"><p className="font-semibold">No se pudieron guardar todos los cambios</p>{serverError && <p className="mt-1">{serverError}</p>}{fieldErrorList.length > 0 && <ul className="mt-2 list-inside list-disc">{fieldErrorList.map((message) => <li key={message}>{message}</li>)}</ul>}</div>}
      {successMessage && <p role="status" className="rounded-lg border border-success/30 bg-success-soft p-4 text-sm text-success">{successMessage}</p>}

      <form noValidate onSubmit={submit} className="space-y-5">
        <ExpedientDataSection values={draft} errors={errors} update={update} disabled={catalogsLoading || submitting} modalities={catalogs.modalities} statuses={catalogs.statuses} />
        <GraduateSection values={draft} errors={errors} update={update} disabled={catalogsLoading || submitting} schools={catalogs.schools} graduates={[]} graduatesLoading={false} graduatesError={null} graduateQuery="" onGraduateQueryChange={() => undefined} onRetryGraduates={() => undefined} editMode />
        <Card className="overflow-hidden">
          <div className="border-b border-outline bg-brand-soft/30 px-5 py-4 sm:px-6">
            <h2 className="text-base font-semibold">Título del trabajo de investigación</h2>
            <p className="mt-0.5 text-xs text-muted">Opcional si aún no existe un título. Un título guardado no se puede vaciar.</p>
          </div>
          <div className="p-5 sm:p-6">
            <label htmlFor="research-title" className="mb-1.5 block text-xs font-medium text-muted">Título de tesis o artículo (opcional)</label>
            <textarea id="research-title" value={draft.researchTitle} onChange={(event) => update('researchTitle', event.target.value)} rows={4} aria-invalid={Boolean(errors.researchTitle)} aria-describedby={errors.researchTitle ? 'research-title-error' : undefined} className={`w-full resize-y rounded-lg border bg-white px-3 py-2.5 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${errors.researchTitle ? 'border-danger' : 'border-outline'}`} disabled={submitting} />
            {errors.researchTitle && <p id="research-title-error" className="mt-1.5 text-xs text-danger">{errors.researchTitle}</p>}
          </div>
        </Card>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-outline pt-4">
          <Link to="/expedientes" className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium text-muted hover:bg-brand-soft/40">Cancelar</Link>
          <Button type="submit" disabled={submitting || catalogsLoading || !isDirty} aria-busy={submitting}><Save size={17} aria-hidden="true" />{submitting ? 'Guardando…' : 'Guardar cambios'}</Button>
        </div>
      </form>
    </div>
  )
}
