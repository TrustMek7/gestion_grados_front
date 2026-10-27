import { Link } from 'react-router'
import type { BackendSectionKey } from './backend-sections'
import { BACKEND_SECTIONS } from './backend-sections'

export function BackendDetailNav({ section }: { section: BackendSectionKey }) {
  return (
    <nav aria-label="Secciones del expediente" className="overflow-x-auto border-b border-outline">
      <div className="flex min-w-max gap-1">
        {BACKEND_SECTIONS.map((item) => (
          <Link
            key={item.key}
            to={`?seccion=${item.key}`}
            aria-current={section === item.key ? 'page' : undefined}
            className={`border-b-2 px-4 py-3 text-sm font-medium ${
              section === item.key
                ? 'border-brand text-brand'
                : 'border-transparent text-muted hover:text-brand'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
