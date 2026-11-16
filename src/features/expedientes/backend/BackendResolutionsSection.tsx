import { useState } from 'react'
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import type { ExpedientDetail, ExpedientResolution } from '../api/api-types'
import type { ResolutionResponse } from '../../resoluciones/api/resolution-types'
import { getExpedientDetail } from '../api/expedients-service'
import { ResolutionForm } from '../../resoluciones/ResolutionForm'
import { ResolutionDeleteDialog } from '../../resoluciones/ResolutionDeleteDialog'
import { downloadResolutionDocument, reloadResolution, storedDocumentId } from '../../resoluciones/api/resolution-document-service'

interface BackendResolutionsSectionProps {
  backendId: number
  detail: ExpedientDetail
  canManage: boolean
  onSaved: (detail: ExpedientDetail) => void
}

function toResolutionResponse(resolution: ExpedientResolution, expedientId: number): ResolutionResponse {
  return {
    id: resolution.id,
    expedientId,
    number: resolution.number,
    resolutionDate: resolution.date,
    resolutionType: resolution.type,
    fileUrl: resolution.fileUrl,
  }
}

function saveFile(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.download = filename.replace(/[\\/:*?"<>|]+/g, '-')
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 1000)
}

export function BackendResolutionsSection({ backendId, detail, canManage, onSaved }: BackendResolutionsSectionProps) {
  const [editing, setEditing] = useState<ResolutionResponse>()
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<ResolutionResponse>()
  const [trigger, setTrigger] = useState<HTMLElement | null>(null)
  const [notice, setNotice] = useState('')
  const [documentError, setDocumentError] = useState('')

  async function openDocument(id: number) {
    setDocumentError('')
    try {
      const current = await reloadResolution(id)
      if (!current.fileUrl) { setDocumentError('Esta resolución no tiene un documento disponible.'); return }
      const url = new URL(current.fileUrl)
      if (url.protocol !== 'http:' && url.protocol !== 'https:') { setDocumentError('El enlace tiene un esquema no permitido y no se abrirá.'); return }
      const storedId = storedDocumentId(current.fileUrl)
      if (storedId === null) { window.open(url.toString(), '_blank', 'noopener,noreferrer'); return }
      try {
        saveFile(await downloadResolutionDocument(storedId), `${current.number}.pdf`)
      } catch {
        setDocumentError('No se pudo descargar el PDF almacenado. Vuelve a intentarlo.')
      }
    } catch {
      setDocumentError('No se pudo releer la resolución para abrir el documento.')
    }
  }

  function startCreate() {
    setEditing(undefined)
    setCreating(true)
    setNotice('')
  }

  function startEdit(resolution: ExpedientResolution) {
    setCreating(false)
    setEditing(toResolutionResponse(resolution, backendId))
    setNotice('')
  }

  async function refreshDetail(resolution: ResolutionResponse, message: string) {
    try {
      onSaved(await getExpedientDetail(backendId))
      setNotice(message)
    } catch {
      setNotice(`La operación de ${resolution.number} se completó, pero no se pudo actualizar el detalle. Recarga la página.`)
    }
  }

  function handleSaved(resolution: ResolutionResponse, created: boolean) {
    setCreating(false)
    setEditing(undefined)
    void refreshDetail(resolution, `Resolución ${resolution.number} ${created ? 'registrada' : 'actualizada'} correctamente.`)
  }

  function handleDeleted(resolution: ResolutionResponse) {
    setDeleting(undefined)
    void refreshDetail(resolution, `Resolución ${resolution.number} eliminada correctamente.`)
  }

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Resoluciones del expediente</h2>
            <p className="mt-1 text-sm text-muted">Resoluciones registradas en el servidor para este expediente.</p>
          </div>
          {canManage && <Button onClick={startCreate}><Plus size={16} aria-hidden="true" />Nueva resolución</Button>}
        </div>
        {!canManage && <p className="mt-3 text-xs text-muted">Solo lectura: se requiere el rol ADMIN_GT para editar.</p>}
        {notice && <p role="status" className="mt-4 rounded-lg bg-success-soft p-3 text-sm text-success">{notice}</p>}
        {documentError && <p role="alert" className="mt-4 text-sm text-danger">{documentError}</p>}
        {detail.resolutions.length ? (
          <ul className="mt-5 divide-y divide-outline">
            {detail.resolutions.map((resolution) => {
              const response = toResolutionResponse(resolution, backendId)
              return (
                <li key={resolution.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <h3 className="font-medium">{resolution.number}</h3>
                    <p className="mt-1 text-xs text-muted">
                      {resolution.type ?? 'Sin tipo'} · {resolution.date ?? 'Sin fecha'}
                    </p>
                    <p className="mt-1 max-w-xl truncate text-xs text-muted" title={resolution.fileUrl ?? undefined}>
                      {resolution.fileUrl ?? 'Sin URL de documento'}
                    </p>
                    {resolution.fileUrl && <Button variant="ghost" className="mt-1" onClick={() => void openDocument(resolution.id)}>Ver documento</Button>}
                  </div>
                  {canManage && (
                    <div className="flex gap-1">
                      <Button variant="ghost" aria-label={`Editar resolución ${resolution.number}`} onClick={() => startEdit(resolution)}>
                        <Pencil size={16} aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" aria-label={`Eliminar resolución ${resolution.number}`} onClick={(event) => {
                        setTrigger(event.currentTarget)
                        setDeleting(response)
                      }}>
                        <Trash2 size={16} aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="mt-5 flex items-center gap-3 rounded-lg bg-canvas p-5 text-sm text-muted">
            <FileText size={18} aria-hidden="true" />No hay resoluciones registradas para este expediente.
          </div>
        )}
      </Card>
      {(creating || editing) && canManage && (
        <ResolutionForm
          key={editing?.id ?? `new-${backendId}`}
          initial={editing}
          expedients={[{ id: backendId, number: detail.summary.number }]}
          expedientLabel={detail.summary.number}
          onCancel={() => { setCreating(false); setEditing(undefined) }}
          onSaved={handleSaved}
        />
      )}
      {deleting && (
        <ResolutionDeleteDialog
          resolution={deleting}
          expedientLabel={detail.summary.number}
          restoreFocusTarget={trigger}
          onCancel={() => setDeleting(undefined)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  )
}
