import { useId } from 'react'
import type { SelectHTMLAttributes } from 'react'

export function SelectField({ label, id, className = '', children, error, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string }) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  return (
    <div className="min-w-0">
      <label htmlFor={fieldId} className="mb-1.5 block text-xs font-medium text-muted">{label}</label>
      <select
        id={fieldId}
        {...props}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={error ? `${fieldId}-error` : props['aria-describedby']}
        className={`min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-sm text-ink disabled:opacity-50 ${error ? 'border-danger' : 'border-outline'} ${className}`}
      >{children}</select>
      {error && <p id={`${fieldId}-error`} className="mt-1.5 text-xs text-danger">{error}</p>}
    </div>
  )
}
