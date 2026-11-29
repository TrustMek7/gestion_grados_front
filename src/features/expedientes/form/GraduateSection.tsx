import { UserRoundPlus, UsersRound } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { InputField } from '../../../shared/ui/InputField'
import { SelectField } from '../../../shared/ui/SelectField'
import type { CatalogItem, GraduateResponse } from '../api/api-types'
import { filterActiveCatalogItems } from '../hooks/use-catalogs'
import type { CommonFieldProps } from './form-types'

interface GraduateSectionProps extends CommonFieldProps {
  schools: CatalogItem[]
  schoolProblem?: string | null
  graduates: GraduateResponse[]
  graduatesLoading: boolean
  graduatesError: string | null
  graduateQuery: string
  onGraduateQueryChange: (value: string) => void
  onRetryGraduates: () => void
  editMode?: boolean
}

export function GraduateSection({
  values,
  errors,
  update,
  disabled,
  schools,
  schoolProblem,
  graduates,
  graduatesLoading,
  graduatesError,
  graduateQuery,
  onGraduateQueryChange,
  onRetryGraduates,
  editMode = false,
}: GraduateSectionProps) {
  const availableSchools = filterActiveCatalogItems(schools, Number(values.schoolId) || null)
  const query = graduateQuery.trim().toLocaleLowerCase('es')
  const filteredGraduates = graduates.filter((graduate) => {
    const fullName = `${graduate.firstNames} ${graduate.lastNames}`.toLocaleLowerCase('es')
    const documentNumber = graduate.documentNumber?.toLocaleLowerCase('es') ?? ''
    return !query || fullName.includes(query) || documentNumber.includes(query)
  })

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-outline bg-brand-soft/30 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-white text-brand shadow-sm">
            <UsersRound size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Datos del graduando</h2>
            <p className="mt-0.5 text-xs text-muted">Asocia el expediente con una persona registrada o crea su ficha.</p>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        {!editMode && <fieldset disabled={disabled}>
          <legend className="mb-3 text-sm font-medium">¿Cómo deseas asociar al graduando?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${values.graduateMode === 'existing' ? 'border-brand bg-brand-soft/30' : 'border-outline hover:bg-canvas'}`}>
              <input
                type="radio"
                name="graduate-mode"
                value="existing"
                checked={values.graduateMode === 'existing'}
                onChange={() => update('graduateMode', 'existing')}
                className="size-4 accent-brand"
              />
              <span className="text-sm font-medium">Seleccionar egresado existente</span>
            </label>
            <label className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${values.graduateMode === 'new' ? 'border-brand bg-brand-soft/30' : 'border-outline hover:bg-canvas'}`}>
              <input
                type="radio"
                name="graduate-mode"
                value="new"
                checked={values.graduateMode === 'new'}
                onChange={() => update('graduateMode', 'new')}
                className="size-4 accent-brand"
              />
              <span className="flex items-center gap-2 text-sm font-medium">
                <UserRoundPlus size={16} aria-hidden="true" className="text-brand" />
                Registrar nuevo egresado
              </span>
            </label>
          </div>
        </fieldset>}

        {editMode ? (
          <div className="space-y-4 border-t border-outline pt-5">
            <p role="note" className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm text-warning">
              Los cambios en los datos del graduando se aplican a todos sus expedientes.
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              <InputField label="Nombres" value={values.firstNames} onChange={(event) => update('firstNames', event.target.value)} error={errors.firstNames} required maxLength={150} autoComplete="given-name" disabled={disabled} />
              <InputField label="Apellidos" value={values.lastNames} onChange={(event) => update('lastNames', event.target.value)} error={errors.lastNames} required maxLength={150} autoComplete="family-name" disabled={disabled} />
              <InputField label="Número de documento (opcional)" value={values.documentNumber} onChange={(event) => update('documentNumber', event.target.value)} error={errors.documentNumber} maxLength={30} autoComplete="off" disabled={disabled} />
              <SelectField label="Escuela profesional *" value={values.schoolId} onChange={(event) => update('schoolId', event.target.value)} required error={errors.schoolId} disabled={disabled || availableSchools.length === 0}>
                <option value="">{availableSchools.length ? 'Selecciona una escuela' : schoolProblem ?? 'No hay escuelas disponibles'}</option>
                {availableSchools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
              </SelectField>
              <InputField label="Especialidad o programa (opcional)" value={values.academicProgram} onChange={(event) => update('academicProgram', event.target.value)} error={errors.academicProgram} maxLength={200} disabled={disabled} className="sm:col-span-2" />
            </div>
          </div>
        ) : values.graduateMode === 'existing' ? (
          <div className="space-y-4">
            <InputField
              label="Buscar por nombre o documento"
              type="search"
              value={graduateQuery}
              onChange={(event) => onGraduateQueryChange(event.target.value)}
              placeholder="Escribe un nombre o número de documento"
              autoComplete="off"
              disabled={disabled || graduatesLoading}
            />
            <SelectField
              label="Egresado *"
              value={values.graduateId}
              onChange={(event) => update('graduateId', event.target.value)}
              required
              error={errors.graduateId}
              disabled={disabled || graduatesLoading || Boolean(graduatesError)}
            >
              <option value="">Selecciona un egresado</option>
              {filteredGraduates.map((graduate) => (
                <option key={graduate.id} value={graduate.id}>
                  {graduate.firstNames} {graduate.lastNames}
                  {graduate.documentNumber ? ` · ${graduate.documentNumber}` : ''}
                </option>
              ))}
            </SelectField>
            {graduatesLoading && <p role="status" className="text-xs text-muted">Cargando egresados…</p>}
            {graduatesError && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger">
                <span>{graduatesError}</span>
                <Button variant="secondary" onClick={onRetryGraduates}>Reintentar</Button>
              </div>
            )}
            {!graduatesLoading && !graduatesError && graduates.length === 0 && (
              <p className="rounded-lg bg-canvas p-3 text-sm text-muted">No hay egresados registrados. Puedes cambiar a “Registrar nuevo egresado”.</p>
            )}
            {!graduatesLoading && !graduatesError && graduates.length > 0 && filteredGraduates.length === 0 && (
              <p role="status" className="text-sm text-muted">No hay coincidencias. Prueba con otro nombre o documento.</p>
            )}
          </div>
        ) : (
          <div className="grid gap-5 border-t border-outline pt-5 sm:grid-cols-2">
            <InputField
              label="Nombres"
              value={values.firstNames}
              onChange={(event) => update('firstNames', event.target.value)}
              error={errors.firstNames}
              required
              maxLength={150}
              autoComplete="given-name"
              disabled={disabled}
            />
            <InputField
              label="Apellidos"
              value={values.lastNames}
              onChange={(event) => update('lastNames', event.target.value)}
              error={errors.lastNames}
              required
              maxLength={150}
              autoComplete="family-name"
              disabled={disabled}
            />
            <InputField
              label="Número de documento (opcional)"
              value={values.documentNumber}
              onChange={(event) => update('documentNumber', event.target.value)}
              error={errors.documentNumber}
              maxLength={30}
              autoComplete="off"
              disabled={disabled}
            />
            <SelectField
              label="Escuela profesional *"
              value={values.schoolId}
              onChange={(event) => update('schoolId', event.target.value)}
              required
              error={errors.schoolId}
              disabled={disabled || availableSchools.length === 0}
            >
              <option value="">{availableSchools.length ? 'Selecciona una escuela' : schoolProblem ?? 'No hay escuelas disponibles'}</option>
              {availableSchools.map((school) => (
                <option key={school.id} value={school.id}>{school.name}</option>
              ))}
            </SelectField>
            <InputField
              label="Especialidad o programa (opcional)"
              value={values.academicProgram}
              onChange={(event) => update('academicProgram', event.target.value)}
              error={errors.academicProgram}
              maxLength={200}
              disabled={disabled}
              className="sm:col-span-2"
            />
          </div>
        )}
      </div>
    </Card>
  )
}
