const rawBaseUrl = import.meta.env.VITE_API_BASE_URL

if (!rawBaseUrl && !import.meta.env.DEV) {
  throw new Error('VITE_API_BASE_URL no está definido. Revisa tu archivo .env.')
}

export const apiBaseUrl: string = (rawBaseUrl || 'http://localhost:8080/api/v1').replace(/\/+$/, '')

// Helper para construir URLs completas sin dobles barras
export const api = {
  base: () => apiBaseUrl,
  authMe: () => `${api.base()}/auth/me`,
  dashboard: () => `${api.base()}/dashboard`,
  expedients: () => `${api.base()}/expedients`,
  expedient: (id: number | string) => `${api.base()}/expedients/${id}`,
  expedientDetail: (id: number | string) => `${api.expedient(id)}/detail`,
  expedientAcademic: (id: number | string) => `${api.expedient(id)}/academic`,
  resolutions: () => `${api.base()}/resolutions`,
  resolution: (id: number | string) => `${api.resolutions()}/${id}`,
  graduates: () => `${api.base()}/graduates`,
  graduate: (id: number | string) => `${api.base()}/graduates/${id}`,
  researchWorks: () => `${api.base()}/research-works`,
  researchWork: (id: number | string) => `${api.base()}/research-works/${id}`,
  catalogs: () => `${api.base()}/catalogs`,
  schools: () => `${api.catalogs()}/schools`,
  modalities: () => `${api.catalogs()}/degree-modalities`,
  statuses: () => `${api.catalogs()}/expedient-statuses`,
  teachers: () => `${api.catalogs()}/teachers`,
  teachersList: () => `${api.base()}/teachers`,
  teacher: (id: number | string) => `${api.base()}/teachers/${id}`,
  teacherHistory: (id: number | string) => `${api.base()}/teachers/${id}/history`,
  reports: () => `${api.base()}/reports`,
}
