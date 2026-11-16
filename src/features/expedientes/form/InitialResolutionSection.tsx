import { Stamp } from 'lucide-react'
import { Card } from '../../../shared/ui/Card'
import { InputField } from '../../../shared/ui/InputField'
import { resolutionPdfEnabled } from '../../resoluciones/api/resolution-document-service'
import type { InitialResolution, InitialResolutionErrors } from './initial-resolution'

export function InitialResolutionSection({ value, errors, disabled, onChange }: {
  value: InitialResolution
  errors: InitialResolutionErrors
  disabled: boolean
  onChange: (value: InitialResolution) => void
}) {
  const set = <K extends keyof InitialResolution>(key: K, next: InitialResolution[K]) => onChange({ ...value, [key]: next })
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-outline bg-brand-soft/30 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-white text-brand shadow-sm">
            <Stamp size={18} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Resolución</h2>
            <p className="mt-0.5 text-xs text-muted">Opcional. Número de resolución y su PDF; queda vinculada al expediente.</p>
          </div>
        </div>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
        <InputField label="Número de resolución" value={value.number} onChange={(event) => set('number', event.target.value)} error={errors.number} maxLength={100} autoComplete="off" placeholder="Ej. R-0457-2026-FIPS" disabled={disabled} />
        <InputField label="Fecha de resolución (opcional)" type="date" value={value.date} onChange={(event) => set('date', event.target.value)} disabled={disabled} />
        <InputField label="Tipo de resolución (opcional)" value={value.type} onChange={(event) => set('type', event.target.value)} error={errors.type} maxLength={50} placeholder="Ej. Aprobación de plan" disabled={disabled} />
        {resolutionPdfEnabled && <div className="min-w-0">
          <label htmlFor="initial-resolution-pdf" className="mb-1.5 block text-xs font-medium text-muted">PDF de la resolución (opcional)</label>
          <input
            id="initial-resolution-pdf"
            type="file"
            accept="application/pdf,.pdf"
            disabled={disabled}
            aria-invalid={Boolean(errors.pdf)}
            aria-describedby={errors.pdf ? 'initial-resolution-pdf-error' : 'initial-resolution-pdf-hint'}
            className="block w-full text-sm"
            onChange={(event) => set('pdf', event.target.files?.[0] ?? null)}
          />
          <p id="initial-resolution-pdf-hint" className="mt-1.5 text-xs text-muted">PDF de hasta 10 MB.</p>
          {errors.pdf && <p id="initial-resolution-pdf-error" className="mt-1.5 text-xs text-danger">{errors.pdf}</p>}
        </div>}
      </div>
    </Card>
  )
}
