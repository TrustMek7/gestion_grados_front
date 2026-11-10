import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Save } from 'lucide-react'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { InputField } from '../../shared/ui/InputField'
import { SelectField } from '../../shared/ui/SelectField'
import { resolutionFormFromResponse } from './api/resolution-mappers'
import type { ResolutionResponse } from './api/resolution-types'
import {
  resolutionTypeSuggestions,
  validateResolutionForm,
} from './resolution-form-model'
import type {
  ResolutionExpedientOption,
  ResolutionFormErrors,
} from './resolution-form-model'
import { useResolutionSave } from './hooks/use-resolution-save'
import { RESOLUTION_PDF_MAX_BYTES, resolutionPdfEnabled, uploadResolutionDocument } from './api/resolution-document-service'

interface ResolutionFormProps {
  initial?: ResolutionResponse
  expedients: ResolutionExpedientOption[]
  expedientLabel: string
  onCancel: () => void
  onSaved: (resolution: ResolutionResponse, created: boolean) => void
}

export function ResolutionForm({
  initial,
  expedients,
  expedientLabel,
  onCancel,
  onSaved,
}: ResolutionFormProps) {
  const initialValues = initial ? resolutionFormFromResponse(initial) : null
  const [expedientId, setExpedientId] = useState('')
  const [number, setNumber] = useState(initialValues?.number ?? '')
  const [date, setDate] = useState(initialValues?.date ?? '')
  const [type, setType] = useState(initialValues?.type ?? '')
  const [fileUrl, setFileUrl] = useState(initialValues?.fileUrl ?? '')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [documentError, setDocumentError] = useState('')
  const [documentBusy, setDocumentBusy] = useState(false)
  const [localErrors, setLocalErrors] = useState<ResolutionFormErrors>({})
  const typeListId = useId()
  const { save, saving, error, fieldErrors, clearError, clearFieldError } = useResolutionSave()
  const errors = { ...fieldErrors, ...localErrors }
  const noExpedients = !initial && expedients.length === 0
  const summaryError = error || (Object.keys(localErrors).length ? 'Revisa los campos marcados.' : '')

  function clearCorrectedField(field: keyof ResolutionFormErrors) {
    setLocalErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
    clearFieldError(field)
    clearError()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const selectedExpedientId = initial?.expedientId ?? Number(expedientId)
    const values = { number, date, type, fileUrl }
    const nextErrors = validateResolutionForm(values, selectedExpedientId)
    setLocalErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    const saved = await save(initial ?? null, selectedExpedientId, values)
    if (!saved) return
    if (pdfFile && resolutionPdfEnabled) {
      setDocumentBusy(true)
      setDocumentError('')
      try {
        await uploadResolutionDocument(saved.id, pdfFile)
      } catch {
        setDocumentError('La resolución sí quedó guardada, pero falló la subida del PDF. Puedes reintentar desde la edición de la resolución.')
        onSaved(saved, initial === undefined)
        setDocumentBusy(false)
        return
      }
      setDocumentBusy(false)
    }
    onSaved(saved, initial === undefined)
  }

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{initial ? 'Editar resolución' : 'Registrar resolución'}</h2>
      {noExpedients && (
        <p role="status" className="mt-3 rounded-lg bg-warning-soft p-4 text-sm text-warning">
          No hay expedientes del servidor disponibles para registrar resoluciones.
        </p>
      )}
      <form noValidate onSubmit={submit} aria-busy={saving || documentBusy} className="mt-5 space-y-5">
        {summaryError && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{summaryError}</p>}
        {documentError && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{documentError}</p>}
        <fieldset disabled={saving || documentBusy} className="grid gap-5 sm:grid-cols-2">
          {initial ? (
            <InputField label="Expediente" value={expedientLabel} readOnly disabled />
          ) : (
            <SelectField
              label="Expediente"
              value={expedientId}
              onChange={(event) => {
                setExpedientId(event.target.value)
                clearCorrectedField('expedientId')
              }}
              error={errors.expedientId}
              disabled={noExpedients}
              required
            >
              <option value="">Selecciona un expediente</option>
              {expedients.map((option) => (
                <option key={option.id} value={option.id}>{option.number}</option>
              ))}
            </SelectField>
          )}
          <InputField
            label="Número de resolución"
            required
            maxLength={100}
            value={number}
            onChange={(event) => {
              setNumber(event.target.value)
              clearCorrectedField('number')
            }}
            error={errors.number}
            autoFocus
          />
          <InputField
            label="Fecha de resolución (opcional)"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value)
              clearCorrectedField('date')
            }}
            error={errors.date}
          />
          <div>
            <InputField
              label="Tipo de resolución"
              list={typeListId}
              maxLength={50}
              value={type}
              onChange={(event) => {
                setType(event.target.value)
                clearCorrectedField('type')
              }}
              error={errors.type}
              placeholder="Asesor, Jurado u otro tipo"
            />
            <datalist id={typeListId}>
              {resolutionTypeSuggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}
            </datalist>
          </div>
          <div className="sm:col-span-2">
            <InputField
              label="Enlace al documento"
              type="url"
              value={fileUrl}
              onChange={(event) => {
                setFileUrl(event.target.value)
                clearCorrectedField('fileUrl')
              }}
              error={errors.fileUrl}
              placeholder="https://example.com/documento.pdf"
            />
            <p className="mt-2 text-xs text-muted">Enlace opcional registrado en la resolución.</p>
          </div>
          {resolutionPdfEnabled && <div className="sm:col-span-2">
            <label className="block text-sm font-medium" htmlFor="resolution-pdf">PDF de la resolución</label>
            <input id="resolution-pdf" className="mt-1 block w-full text-sm" type="file" accept="application/pdf,.pdf" onChange={(event) => {
              const selected = event.target.files?.[0] ?? null
              if (selected && (selected.type !== 'application/pdf' || selected.size > RESOLUTION_PDF_MAX_BYTES)) {
                setDocumentError(selected.type !== 'application/pdf' ? 'Selecciona un archivo PDF.' : 'El archivo supera el límite de 20 MB.')
                event.target.value = ''
                setPdfFile(null)
              } else { setDocumentError(''); setPdfFile(selected) }
            }} />
            <p className="mt-1 text-xs text-muted">Hasta 20 MB. La carga depende del endpoint pendiente del backend.</p>
          </div>}
        </fieldset>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={saving || documentBusy}>Cancelar</Button>
          <Button type="submit" disabled={saving || documentBusy || noExpedients}>
            <Save size={16} aria-hidden="true" />
            {saving || documentBusy ? 'Guardando…' : 'Guardar resolución'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
