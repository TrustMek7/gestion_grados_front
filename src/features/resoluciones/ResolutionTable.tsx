import { Link } from 'react-router'
import { formatDate } from '../dashboard/dashboard-model'
import type { ResolutionListItem } from './resolution-list-model'

export function ResolutionTable({ items }: { items: ResolutionListItem[] }) {
  return (
    <div
      role="region"
      aria-labelledby="resolutions-title"
      tabIndex={0}
      className="overflow-x-auto focus-visible:-outline-offset-2"
    >
      <table className="w-full min-w-180 text-left text-sm">
        <caption className="sr-only">Resoluciones registradas en el servidor.</caption>
        <thead className="border-y border-outline bg-brand-soft/30 text-[11px] tracking-wide text-muted uppercase">
          <tr>
            <th scope="col" className="px-5 py-3 font-semibold">Resolución</th>
            <th scope="col" className="px-5 py-3 font-semibold">Fecha</th>
            <th scope="col" className="px-5 py-3 font-semibold">Tipo</th>
            <th scope="col" className="px-5 py-3 font-semibold">Expediente</th>
            <th scope="col" className="px-5 py-3 font-semibold">Documento</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline">
          {items.map(({ resolution, expedientNumber }) => {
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
                  <Link to={`/expedientes/${resolution.expedientId}`} className="font-medium text-brand hover:underline">
                    {expedientLabel}
                  </Link>
                </td>
                <td className="px-5 py-4 text-xs text-muted">
                  <span className="block max-w-64 truncate" title={resolution.fileUrl ?? undefined}>
                    {resolution.fileUrl ?? 'Sin documento'}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
