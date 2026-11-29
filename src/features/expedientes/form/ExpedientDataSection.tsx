import { CalendarDays, FileText } from 'lucide-react'
import { Card } from '../../../shared/ui/Card'
import { InputField } from '../../../shared/ui/InputField'
import { SelectField } from '../../../shared/ui/SelectField'
import { today } from '../dossier-model'
import { filterActiveCatalogItems } from '../hooks/use-catalogs'
import type { CatalogItem } from '../api/api-types'
import type { CommonFieldProps } from './form-types'

interface ExpedientDataSectionProps extends CommonFieldProps {
  modalities: CatalogItem[]
  statuses: CatalogItem[]
  modalityProblem?: string | null
  statusProblem?: string | null
}

export function ExpedientDataSection({
  values,
  errors,
  update,
  disabled,
  modalities,
  statuses,
  modalityProblem,
  statusProblem,
}: ExpedientDataSectionProps) {
  const availableModalities = filterActiveCatalogItems(modalities, Number(values.modalityId) || null)
  const availableStatuses = filterActiveCatalogItems(statuses, Number(values.statusId) || null)
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-outline bg-brand-soft/30 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-white text-brand shadow-sm">
            <FileText size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Datos del expediente</h2>
            <p className="mt-0.5 text-xs text-muted">Número, fecha de inicio, modalidad y estado inicial.</p>
          </div>
        </div>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <InputField
          label="Número de expediente"
          value={values.number}
          onChange={(event) => update('number', event.target.value)}
          error={errors.number}
          required
          maxLength={100}
          autoComplete="off"
          placeholder="Ej. GT-2026-0142"
          disabled={disabled}
        />
        <InputField
          label="Fecha de inicio"
          type="date"
          value={values.startDate}
          onChange={(event) => update('startDate', event.target.value)}
          error={errors.startDate}
          required
          max={today()}
          disabled={disabled}
        />
        <SelectField
          label="Modalidad *"
          value={values.modalityId}
          onChange={(event) => update('modalityId', event.target.value)}
          required
          error={errors.modalityId}
          disabled={disabled || availableModalities.length === 0}
        >
          <option value="">{availableModalities.length ? 'Selecciona una modalidad' : modalityProblem ?? 'No hay modalidades disponibles'}</option>
          {availableModalities.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </SelectField>
        <SelectField
          label="Estado inicial *"
          value={values.statusId}
          onChange={(event) => update('statusId', event.target.value)}
          required
          error={errors.statusId}
          disabled={disabled || availableStatuses.length === 0}
        >
          <option value="">{availableStatuses.length ? 'Selecciona un estado' : statusProblem ?? 'No hay estados disponibles'}</option>
          {availableStatuses.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </SelectField>
        <p className="flex items-start gap-2 text-xs leading-5 text-muted sm:col-span-2">
          <CalendarDays size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
          La fecha se registra tal como aparece en el calendario, sin ajustes de zona horaria.
        </p>
      </div>
    </Card>
  )
}
