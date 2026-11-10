import { useLocation, useParams } from 'react-router'
import { DossierMockFormPage } from './DossierMockFormPage'
import { ExpedientForm } from './form/ExpedientForm'
import { ExpedientEditForm } from './form/ExpedientEditForm'
import { CreatedExpedientNotice } from './form/CreatedExpedientNotice'
import type { ExpedientCreationState, PendingResearchWork } from './form/ExpedientForm'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPendingResearchWork(value: unknown): value is PendingResearchWork {
  return isRecord(value)
    && typeof value.title === 'string'
    && (typeof value.modalityName === 'string' || value.modalityName === null)
}

function readCreationState(value: unknown): ExpedientCreationState | null {
  if (!isRecord(value) || value.saved !== true
    || typeof value.expedientId !== 'number' || typeof value.number !== 'string') return null

  const pendingResearchWork = isPendingResearchWork(value.pendingResearchWork)
    ? value.pendingResearchWork
    : undefined
  const researchError = typeof value.researchError === 'string' ? value.researchError : undefined
  const resolutionError = typeof value.resolutionError === 'string' ? value.resolutionError : undefined
  return {
    saved: true,
    expedientId: value.expedientId,
    number: value.number,
    ...(pendingResearchWork ? { pendingResearchWork } : {}),
    ...(researchError ? { researchError } : {}),
    ...(resolutionError ? { resolutionError } : {}),
  }
}

export function DossierFormPage() {
  const { id } = useParams()
  const location = useLocation()
  const creationState = readCreationState(location.state)

  if (!id) return <ExpedientForm />
  if (!/^\d+$/.test(id)) return <DossierMockFormPage />
  if (creationState?.pendingResearchWork) return <CreatedExpedientNotice result={creationState} />

  return <ExpedientEditForm key={id} id={Number(id)} creationNotice={creationState ?? undefined} />
}
