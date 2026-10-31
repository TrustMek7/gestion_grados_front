import { useState } from 'react'
import { resolutionClientId as toResolutionClientId, withAdvisor } from '../academic/academic-request-mapper'
import type { AcademicRequest } from '../api/academic-types'
import type { ExpedientDetail } from '../api/api-types'

export interface AdvisorFormValues {
  teacherId: number | ''
  resolutionClientId: string
  assignedAt: string
}

function initialValues(detail: ExpedientDetail): AdvisorFormValues {
  return {
    teacherId: detail.advisor?.teacherId ?? '',
    resolutionClientId: detail.advisor?.resolutionId
      ? toResolutionClientId(detail.advisor.resolutionId)
      : '',
    assignedAt: detail.advisor?.assignedAt ?? '',
  }
}

export function useAdvisorForm(detail: ExpedientDetail) {
  const [values, setValues] = useState<AdvisorFormValues>(() => initialValues(detail))
  const update = (patch: Partial<AdvisorFormValues>) => {
    setValues((current) => ({ ...current, ...patch }))
  }
  const isValid = values.teacherId !== ''
  const toRequest = (current: ExpedientDetail): AcademicRequest => {
    if (values.teacherId === '') return withAdvisor(current, null)
    return withAdvisor(current, {
      id: current.advisor?.id ?? null,
      teacherId: values.teacherId,
      resolutionClientId: values.resolutionClientId || null,
      assignedAt: values.assignedAt || null,
    })
  }
  const reset = (saved: ExpedientDetail) => setValues(initialValues(saved))
  return { values, update, isValid, toRequest, reset }
}
