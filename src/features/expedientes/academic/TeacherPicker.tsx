import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { InputField } from '../../../shared/ui/InputField'
import { SelectField } from '../../../shared/ui/SelectField'
import type { CatalogTeacher } from '../api/api-types'

interface TeacherPickerProps {
  value: number | ''
  onChange: (value: number | '') => void
  teachers: CatalogTeacher[]
  loading: boolean
  error: string
  onRetry: () => void
  disabled?: boolean
  errorMessage?: string
}

export function TeacherPicker({ value, onChange, teachers, loading, error, onRetry, disabled, errorMessage }: TeacherPickerProps) {
  const [query, setQuery] = useState('')
  const normalized = query.trim().toLowerCase()
  const filtered = normalized
    ? teachers.filter((teacher) => teacher.id === value
      || `${teacher.fullName} ${teacher.documentNumber ?? ''}`.toLowerCase().includes(normalized))
    : teachers

  if (error) {
    return (
      <div role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">
        <p>{error}</p>
        <Button variant="secondary" className="mt-2" onClick={onRetry}>Reintentar</Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <InputField
        label="Buscar docente"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Nombre o documento"
        autoComplete="off"
        disabled={disabled || loading}
      />
      <SelectField
        label="Docente *"
        value={value === '' ? '' : String(value)}
        onChange={(event) => onChange(event.target.value === '' ? '' : Number(event.target.value))}
        disabled={disabled || loading}
        required
        error={errorMessage}
      >
        <option value="">{loading ? 'Cargando docentes…' : 'Selecciona un docente'}</option>
        {filtered.map((teacher) => (
          <option key={teacher.id} value={teacher.id}>
            {teacher.fullName}{teacher.documentNumber ? ` (${teacher.documentNumber})` : ''}
          </option>
        ))}
      </SelectField>
    </div>
  )
}
