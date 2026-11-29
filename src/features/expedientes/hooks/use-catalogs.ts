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
  problems: { schools: string | null; modalities: string | null; statuses: string | null }
  reload: () => void
}

type CatalogKey = keyof CatalogsState['problems']

const catalogsTimeoutMs = 15_000

class CatalogsTimeoutError extends Error {
  constructor() {
    super('La carga de catálogos tardó demasiado.')
    this.name = 'CatalogsTimeoutError'
  }
}

export function filterActiveCatalogItems(
  items: CatalogItem[],
  currentId?: number | null
): CatalogItem[] {
  return items.filter((item) => item.active || item.id === currentId)
}

function catalogErrorMessage(error: unknown): string {
  if (error instanceof CatalogsTimeoutError) {
    return 'Los catálogos tardaron demasiado en cargar. Comprueba que el backend esté accesible y vuelve a intentar.'
  }
  if (error instanceof NetworkError) {
    return 'No se pudo conectar con el servidor para cargar los catálogos.'
  }
  if (error instanceof ApiError && error.status >= 500) {
    return 'El servidor no pudo cargar los catálogos. Intenta nuevamente.'
  }
  if (error instanceof Error && error.message.includes('respuesta inválida')) return error.message
  return 'No se pudieron cargar los catálogos. Intenta nuevamente.'
}

const catalogLabels: Record<CatalogKey, string> = {
  schools: 'escuelas profesionales',
  modalities: 'modalidades',
  statuses: 'estados de expediente',
}

function noActiveOptions(items: CatalogItem[], label: string): string | null {
  return items.some((item) => item.active)
    ? null
    : `El servidor no tiene ${label} activos. Solicita que carguen el catálogo y vuelve a intentarlo.`
}

function isAbortError(error: unknown): boolean {
  return typeof error === 'object' && error !== null
    && 'name' in error && error.name === 'AbortError'
}

export function useCatalogs(): CatalogsState {
  const [schools, setSchools] = useState<CatalogItem[]>([])
  const [modalities, setModalities] = useState<CatalogItem[]>([])
  const [statuses, setStatuses] = useState<CatalogItem[]>([])
  const [requestProblems, setRequestProblems] = useState<Record<CatalogKey, string | null>>({
    schools: null,
    modalities: null,
    statuses: null,
  })
  const [loading, setLoading] = useState(true)
  const [reloadCount, setReloadCount] = useState(0)

  const reload = useCallback(() => setReloadCount((count) => count + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let timedOut = false
    let timeoutId: number | undefined

    async function loadCatalogs() {
      setLoading(true)
      try {
        const timeout = new Promise<never>((_, reject) => {
          timeoutId = window.setTimeout(() => {
            timedOut = true
            controller.abort()
            reject(new CatalogsTimeoutError())
          }, catalogsTimeoutMs)
        })
        const results = await Promise.race([
          Promise.allSettled([
            getSchools(signal),
            getModalities(signal),
            getStatuses(signal),
          ]),
          timeout,
        ])
        if (signal.aborted) return
        const [schoolsResult, modalitiesResult, statusesResult] = results
        const nextProblems: Record<CatalogKey, string | null> = {
          schools: null,
          modalities: null,
          statuses: null,
        }
        const applyResult = (key: CatalogKey, result: PromiseSettledResult<CatalogItem[]>, setItems: (items: CatalogItem[]) => void) => {
          if (result.status === 'fulfilled') {
            setItems(result.value)
            return
          }
          setItems([])
          if (!isAbortError(result.reason)) nextProblems[key] = `${catalogLabels[key]}: ${catalogErrorMessage(result.reason)}`
        }
        applyResult('schools', schoolsResult, setSchools)
        applyResult('modalities', modalitiesResult, setModalities)
        applyResult('statuses', statusesResult, setStatuses)
        setRequestProblems(nextProblems)
      } catch (loadError) {
        if ((timedOut || !signal.aborted) && !isAbortError(loadError)) {
          const message = catalogErrorMessage(loadError)
          setSchools([])
          setModalities([])
          setStatuses([])
          setRequestProblems({ schools: message, modalities: message, statuses: message })
        }
      } finally {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId)
        if (!signal.aborted || timedOut) setLoading(false)
      }
    }

    void loadCatalogs()
    return () => controller.abort()
  }, [reloadCount])

  const problems = {
    schools: requestProblems.schools ?? noActiveOptions(schools, catalogLabels.schools),
    modalities: requestProblems.modalities ?? noActiveOptions(modalities, catalogLabels.modalities),
    statuses: requestProblems.statuses ?? noActiveOptions(statuses, catalogLabels.statuses),
  }
  const error = Object.values(requestProblems).filter((value): value is string => Boolean(value)).join(' ') || null

  return { schools, modalities, statuses, loading, error, problems, reload }
}
