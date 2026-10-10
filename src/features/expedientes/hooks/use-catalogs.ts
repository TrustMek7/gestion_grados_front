import { useCallback, useEffect, useState } from 'react'
import { getModalities, getSchools, getStatuses } from '../api/catalogs-service'
import type { CatalogItem } from '../api/api-types'
import { ApiError, NetworkError } from '../../../shared/api/http-client'

export interface CatalogsState {
  schools: CatalogItem[]
  modalities: CatalogItem[]
  statuses: CatalogItem[]
  loading: boolean
  error: string | null
  reload: () => void
}

export function filterActiveCatalogItems(
  items: CatalogItem[],
  currentId?: number | null
): CatalogItem[] {
  return items.filter((item) => item.active || item.id === currentId)
}

function catalogErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) {
    return 'No se pudo conectar con el servidor para cargar los catálogos.'
  }
  if (error instanceof ApiError && error.status >= 500) {
    return 'El servidor no pudo cargar los catálogos. Intenta nuevamente.'
  }
  return 'No se pudieron cargar los catálogos. Intenta nuevamente.'
}

function isAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null
    && 'name' in error && error.name === 'AbortError'
}

export function useCatalogs(): CatalogsState {
  const [schools, setSchools] = useState<CatalogItem[]>([])
  const [modalities, setModalities] = useState<CatalogItem[]>([])
  const [statuses, setStatuses] = useState<CatalogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadCount, setReloadCount] = useState(0)

  const reload = useCallback(() => setReloadCount((count) => count + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function loadCatalogs() {
      setLoading(true)
      setError(null)
      try {
        const [schoolsResult, modalitiesResult, statusesResult] = await Promise.all([
          getSchools(signal),
          getModalities(signal),
          getStatuses(signal),
        ])
        if (signal.aborted) return
        setSchools(schoolsResult)
        setModalities(modalitiesResult)
        setStatuses(statusesResult)
      } catch (loadError) {
        if (!signal.aborted && !isAbortError(loadError)) {
          setError(catalogErrorMessage(loadError))
        }
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }

    void loadCatalogs()
    return () => controller.abort()
  }, [reloadCount])

  return { schools, modalities, statuses, loading, error, reload }
}
