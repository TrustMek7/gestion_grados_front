import type { ExpedientFormValues, GraduateFormValues } from '../api/expedient-mappers'
import type { CatalogItem } from '../api/api-types'
import type { FormFieldErrors } from '../form-validation'

export interface ExpedientDraft extends ExpedientFormValues, GraduateFormValues {
  graduateMode: 'existing' | 'new'
  researchTitle: string
}

export type UpdateDraft = <K extends keyof ExpedientDraft>(key: K, value: ExpedientDraft[K]) => void

export interface ExpedientCatalogs {
  modalities: CatalogItem[]
  statuses: CatalogItem[]
}

export interface GraduateCatalog {
  schools: CatalogItem[]
}

export interface CommonFieldProps {
  values: ExpedientDraft
  errors: FormFieldErrors
  update: UpdateDraft
  disabled: boolean
}
