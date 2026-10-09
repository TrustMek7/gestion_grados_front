const rawBaseUrl = import.meta.env.VITE_API_BASE_URL

if (!rawBaseUrl) {
  throw new Error('VITE_API_BASE_URL no está definido. Revisa tu archivo .env.')
}

export const apiBaseUrl: string = rawBaseUrl.replace(/\/+$/, '')

// Helper para construir URLs completas sin dobles barras
export const api = {
  base: () => apiBaseUrl,
  expedients: () => `${api.base()}/expedients`,
  expedient: (id: number | string) => `${api.base()}/expedients/${id}`,
  graduates: () => `${api.base()}/graduates`,
  graduate: (id: number | string) => `${api.base()}/graduates/${id}`,
  catalogs: () => `${api.base()}/catalogs`,
  schools: () => `${api.catalogs()}/schools`,
  modalities: () => `${api.catalogs()}/degree-modalities`,
  statuses: () => `${api.catalogs()}/expedient-statuses`,
}
