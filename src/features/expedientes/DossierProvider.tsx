import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { mockUser } from '../auth/mock-session'
import { DossierContext } from './dossier-context'
import type { DossierCatalogs, SaveResult, SyncStatus } from './dossier-context'
import { readDossiers, statuses, storageKey, today, validateDossier } from './dossier-model'
import type { Dossier, DossierInput } from './types'
import type { AcademicData } from './academic/types'
import { validateAcademic } from './academic/academic-model'
import { reviewImport } from '../administracion/import-model'
import type { ImportBatch, ImportRow } from '../administracion/import-model'
import { loadExpedientSummaries, updateExpedientStatus } from './api/expedients-service'
import { getModalities, getSchools, getStatuses } from './api/catalogs-service'
import { ApiError, NetworkError } from '../../shared/api/http-client'
import { getStoredToken, isBackendSyncEnabled } from '../../shared/api/session'
import { useAuth } from '../auth/auth-context'
import { summariesToDossiers } from './backend-mapper'

const emptyCatalogs: DossierCatalogs = { schools: [], modalities: [], statuses: [] }

function syncErrorMessage(error: unknown) {
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor.'
  if (error instanceof ApiError) return error.message
  return 'No se pudieron cargar los expedientes del servidor.'
}

function catalogErrorMessage(error: unknown) {
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor para cargar los catálogos.'
  if (error instanceof ApiError && error.status >= 500) return 'El servidor no pudo cargar los catálogos.'
  return 'No se pudieron cargar los catálogos.'
}

async function fetchBackendDossiers(params: Parameters<typeof loadExpedientSummaries>[0]) {
  const result = await loadExpedientSummaries(params)
  return { dossiers: summariesToDossiers(result.summaries), skippedNumbers: result.skippedNumbers }
}

export function DossierProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState(readDossiers)
  const [storageWarning, setStorageWarning] = useState(false)
  const { state: auth } = useAuth()
  const location = useLocation()
  // Solo se consulta con sesión real y un token; las sesiones de demostración se quedan con datos locales.
  const canSync = isBackendSyncEnabled() && auth.status === 'authenticated' && !auth.isDemo && getStoredToken() !== null
  const [fetchStatus, setSyncStatus] = useState<SyncStatus>('loading')
  const syncStatus: SyncStatus = canSync ? fetchStatus : 'local'
  const [syncSkippedNumbers, setSyncSkippedNumbers] = useState<string[]>([])
  const [attempt, setAttempt] = useState(0)
  const [catalogs, setCatalogs] = useState<DossierCatalogs>(emptyCatalogs)
  const [catalogsReady, setCatalogsReady] = useState(false)
  const [catalogsError, setCatalogsError] = useState<string | null>(null)
  const catalogsLoading = canSync && !catalogsReady && !catalogsError
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  const [syncError, setSyncError] = useState('')

  const searchParams = new URLSearchParams(location.search)
  const schoolName = searchParams.get('escuela')
  const modalityName = searchParams.get('modalidad')
  const statusName = searchParams.get('estado')
  const backendFilters = {
    ...(searchParams.get('q')?.trim() ? { search: searchParams.get('q')!.trim() } : {}),
    ...(schoolName && catalogs.schools.find((item) => item.name === schoolName) ? { schoolId: catalogs.schools.find((item) => item.name === schoolName)!.id } : {}),
    ...(modalityName && catalogs.modalities.find((item) => item.name === modalityName) ? { modalityId: catalogs.modalities.find((item) => item.name === modalityName)!.id } : {}),
    ...(statusName && catalogs.statuses.find((item) => item.name === statusName) ? { statusId: catalogs.statuses.find((item) => item.name === statusName)!.id } : {}),
    ...(searchParams.get('anio')?.match(/^\d{4}$/) ? { year: Number(searchParams.get('anio')) } : {}),
  }

  useEffect(() => {
    if (!canSync) return
    let active = true
    fetchBackendDossiers(backendFilters)
      .then(({ dossiers, skippedNumbers }) => {
        if (!active) return
        setSyncSkippedNumbers(skippedNumbers)
        setRecords(dossiers)
        setSyncError('')
        setSyncStatus('synced')
      })
      .catch((cause: unknown) => {
        if (!active) return
        setRecords([])
        setSyncSkippedNumbers([])
        setSyncError(syncErrorMessage(cause))
        setSyncStatus('offline')
      })
    return () => { active = false }
  }, [attempt, canSync, location.search, catalogs.schools, catalogs.modalities, catalogs.statuses])

  useEffect(() => {
    if (!canSync) return
    const controller = new AbortController()
    Promise.all([
      getSchools(controller.signal),
      getModalities(controller.signal),
      getStatuses(controller.signal),
    ]).then(([schools, modalities, statuses]) => {
      if (controller.signal.aborted) return
      setCatalogs({ schools, modalities, statuses })
      setCatalogsError(null)
      setCatalogsReady(true)
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) {
        setCatalogsError(catalogErrorMessage(cause))
        setCatalogsReady(false)
      }
    })
    return () => controller.abort()
  }, [canSync, catalogAttempt])

  function retrySync() {
    setSyncStatus('loading')
    setSyncError('')
    setAttempt((current) => current + 1)
  }

  function retryCatalogs() {
    setCatalogsError(null)
    setCatalogsReady(false)
    setCatalogAttempt((current) => current + 1)
  }

  function persist(next: Dossier[]) {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next))
      setStorageWarning(false)
    } catch { setStorageWarning(true) }
    setRecords(next)
  }

  function saveAcademic(id: string, data: AcademicData): SaveResult {
    const previous = records.find((record) => record.id === id)
    if (!previous) return { ok: false, message: 'El expediente ya no está disponible.' }
    const errors = validateAcademic(data, previous.openedAt, today())
    if (errors.length) return { ok: false, message: errors.join(' ') }
    const record: Dossier = {
      ...previous,
      academic: data,
      defenseAt: data.defense?.date,
      defenseResult: data.defense?.result,
      updatedAt: today(),
      updatedAtTime: new Date().toISOString(),
      updatedBy: mockUser.name,
    }
    persist(records.map((item) => (item.id === id ? record : item)))

    return { ok: true, id }
  }

  function save(input: DossierInput, previousId?: string): SaveResult {
    const previous = records.find((item) => item.id === previousId)
    if (previousId && !previous) return { ok: false, message: 'El expediente ya no está disponible.' }
    const errors = validateDossier(input, records, previousId)
    if (Object.keys(errors).length) return { ok: false, message: Object.values(errors)[0]! }
    const record: Dossier = {
      ...previous,
      ...input,
      id: input.id.toUpperCase(),
      updatedAt: today(),
      updatedAtTime: new Date().toISOString(),
      updatedBy: mockUser.name,
    }
    const next = previous ? records.map((item) => (item.id === previousId ? record : item)) : [record, ...records]
    persist(next)

    return { ok: true, id: record.id }
  }

  async function updateStatus(
    id: string,
    nextStatus: string | number,
    observations?: string
  ): Promise<SaveResult> {
    const previous = records.find((record) => record.id === id)
    if (!previous) return { ok: false, message: 'El expediente ya no está disponible.' }

    if (previous.backendId !== undefined) {
      if (typeof nextStatus !== 'number') return { ok: false, message: 'Selecciona un estado del catálogo.' }
      if (!canSync) return { ok: false, message: 'Inicia sesión con una cuenta institucional activa para cambiar el estado.' }
      try {
        const summary = await updateExpedientStatus(previous.backendId, nextStatus)
        const statusName = summary.statusName?.trim()
          || catalogs.statuses.find((status) => status.id === nextStatus)?.name
          || previous.status
        const updatedAtTime = summary.updatedAt ?? new Date().toISOString()
        const updated: Dossier = {
          ...previous,
          statusId: nextStatus,
          status: statusName,
          updatedAt: updatedAtTime.slice(0, 10),
          updatedAtTime,
          updatedBy: summary.updatedByName ?? previous.updatedBy,
        }
        setRecords(records.map((item) => (item.id === id ? updated : item)))
        return { ok: true, id, backendSynced: true, summary }
      } catch (error) {
        return { ok: false, message: syncErrorMessage(error) }
      }
    }

    if (typeof nextStatus !== 'string' || !statuses.some((status) => status === nextStatus)) {
      return { ok: false, message: 'Estado inválido.' }
    }
    if (observations && observations.length > 500) {
      return { ok: false, message: 'Las observaciones no pueden superar los 500 caracteres.' }
    }
    const updated: Dossier = {
      ...previous,
      status: nextStatus,
      observations: observations !== undefined ? observations.trim() : previous.observations,
      updatedAt: today(),
      updatedAtTime: new Date().toISOString(),
      updatedBy: mockUser.name,
    }
    persist(records.map((item) => (item.id === id ? updated : item)))

    return { ok: true, id, backendSynced: false, backendNote: 'Cambio guardado únicamente en la sesión de demostración.' }
  }

  function importRecords(rows: ImportRow[], file: string): ImportBatch | null {
    const reviewed = reviewImport(rows, records)
    const valid = reviewed.filter((row) => !row.errors.length)
    if (!valid.length) return null
    const batch: ImportBatch = {
      id: crypto.randomUUID(),
      file,
      date: new Date().toISOString(),
      user: mockUser.name,
      total: rows.length,
      accepted: valid.length,
      rejected: rows.length - valid.length,
      observed: valid.filter((row) => row.warnings.length).length,
    }
    const imported: Dossier[] = valid.map(({ input, warnings }) => ({
      ...input,
      observations: input.observations || (warnings.length ? warnings.join(' ') : undefined),
      updatedAt: today(),
      updatedAtTime: batch.date,
      updatedBy: batch.user,
      importBatch: batch,
    }))
    persist([...imported, ...records])
    return batch
  }

  return <DossierContext.Provider value={{
    records,
    storageWarning,
    syncStatus,
    syncError,
    syncSkipped: syncSkippedNumbers.length,
    syncSkippedNumbers,
    retrySync,
    catalogs,
    catalogsLoading,
    catalogsError,
    retryCatalogs,
    save,
    updateStatus,
    saveAcademic,
    importRecords,
  }}>{children}</DossierContext.Provider>
}
