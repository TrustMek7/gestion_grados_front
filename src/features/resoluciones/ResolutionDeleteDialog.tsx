import { useEffect } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '../../shared/ui/Button'
import type { ResolutionResponse } from './api/resolution-types'
import { useResolutionDelete } from './hooks/use-resolution-delete'

interface ResolutionDeleteDialogProps {
  resolution: ResolutionResponse
  expedientLabel: string
  onCancel: () => void
  onDeleted: (resolution: ResolutionResponse) => void
}

export function ResolutionDeleteDialog({
  resolution,
  expedientLabel,
  onCancel,
  onDeleted,
}: ResolutionDeleteDialogProps) {
  const { remove, deleting, error } = useResolutionDelete()

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !deleting) onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [deleting, onCancel])

  async function confirm() {
    if (await remove(resolution)) onDeleted(resolution)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-resolution-title"
        className="w-full max-w-md rounded-2xl border border-outline bg-white p-6 shadow-2xl"
      >
        <h2 id="delete-resolution-title" className="text-lg font-semibold">Eliminar resolución</h2>
        <p className="mt-3 text-sm text-muted">
          Se eliminará <strong className="text-ink">{resolution.number}</strong> del expediente{' '}
          <strong className="text-ink">{expedientLabel}</strong>. Esta acción no se puede deshacer.
        </p>
        <p className="mt-3 text-xs text-muted">
          Si la resolución está vinculada a un asesor, al jurado o a un sorteo, la operación se bloqueará.
        </p>
        {error && <p role="alert" className="mt-4 rounded-lg bg-danger-soft p-3 text-sm text-danger">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={deleting} autoFocus>Cancelar</Button>
          <Button
            className="border-danger bg-danger text-white hover:border-danger/90 hover:bg-danger/90"
            onClick={confirm}
            disabled={deleting}
          >
            <Trash2 size={16} aria-hidden="true" />
            {deleting ? 'Eliminando…' : 'Confirmar eliminación'}
          </Button>
        </div>
      </div>
    </div>
  )
}
