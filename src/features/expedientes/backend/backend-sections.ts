export const BACKEND_SECTIONS = [
  { key: 'general', label: 'Datos generales' },
  { key: 'asignaciones', label: 'Asesor y jurado' },
  { key: 'resoluciones', label: 'Resoluciones' },
  { key: 'sorteos', label: 'Sorteos externos' },
  { key: 'sustentacion', label: 'Sustentación' },
] as const

export type BackendSectionKey = (typeof BACKEND_SECTIONS)[number]['key']

export function isBackendSection(value: string | null): value is BackendSectionKey {
  return BACKEND_SECTIONS.some((section) => section.key === value)
}
