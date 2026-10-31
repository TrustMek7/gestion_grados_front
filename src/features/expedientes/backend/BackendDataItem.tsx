import type { ReactNode } from 'react'

export function BackendDataItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1.5 break-words text-sm font-medium">{children}</dd>
    </div>
  )
}
