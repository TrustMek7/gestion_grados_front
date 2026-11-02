import { Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '../../shared/ui/Button'
import { formatDate } from '../dashboard/dashboard-model'
import type { ResolutionListItem } from './resolution-list-model'

interface ResolutionTableProps {
  items: ResolutionListItem[]
  canManage: boolean
  onEdit: (resolution: ResolutionListItem['resolution']) => void
  onDelete: (item: ResolutionListItem) => void
}

export function ResolutionTable({ items, canManage, onEdit, onDelete }: ResolutionTableProps) {
  return (
    <div
      role="region"
      aria-labelledby="resolutions-title"
      tabIndex={0}
      className="overflow-x-auto focus-visible:-outline-offset-2"
    >
      <table className="w-full min-w-200 text-left text-sm">
        <caption className="sr-only">Resoluciones registradas en el servidor.</caption>
        <thead className="border-y border-outline bg-brand-soft/30 text-[11px] tracking-wide text-muted uppercase">
          <tr>
            <th scope="col" className="px-5 py-3 font-semibold">Resolución</th>
            <th scope="col" className="px-5 py-3 font-semibold">Fecha</th>
            <th scope="col" className="px-5 py-3 font-semibold">Tipo</th>
            <th scope="col" className="px-5 py-3 font-semibold">Expediente</th>
            <th scope="col" className="px-5 py-3 font-semibold">Documento</th>
            {canManage && <th scope="col" className="px-5 py-3 font-semibold">Acciones</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-outline">
          {items.map((item) => {
            const { resolution, expedientNumber } = item
            const expedientLabel = expedientNumber ?? `Expediente #${resolution.expedientId}`
            return (
              <tr key={resolution.id} className="hover:bg-canvas">
                <th scope="row" className="px-5 py-4 text-sm font-semibold text-brand">
                  {resolution.number}
                </th>
                <td className="whitespace-nowrap px-5 py-4 text-xs">
                  {resolution.resolutionDate ? formatDate(resolution.resolutionDate) : 'Sin fecha'}
                </td>
                <td className="px-5 py-4 text-xs">{resolution.resolutionType ?? 'Sin tipo'}</td>
                <td className="px-5 py-4 text-xs">
                  {expedientNumber ? (
                    <Link to={`/expedientes/${encodeURIComponent(expedientNumber)}`} className="font-medium text-brand hover:underline">
                      {expedientLabel}
                    </Link>
                  ) : <span>{expedientLabel}</span>}
                </td>
                <td className="px-5 py-4 text-xs text-muted">
                  <span className="block max-w-64 truncate" title={resolution.fileUrl ?? undefined}>
                    {resolution.fileUrl ?? 'Sin documento'}
                  </span>
                </td>
                {canManage && (
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        className="px-2.5"
                        aria-label={`Editar resolución ${resolution.number}`}
                        onClick={() => onEdit(resolution)}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-2.5 text-danger hover:bg-danger-soft hover:text-danger"
                        aria-label={`Eliminar resolución ${resolution.number}`}
                        onClick={() => onDelete(item)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
