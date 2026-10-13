import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { mockUser } from '../auth/mock-session'
import { DossierContext } from './dossier-context'
import type { SaveResult, SyncStatus } from './dossier-context'
import { readDossiers, statuses, storageKey, today, validateDossier } from './dossier-model'
import type { Dossier, DossierInput } from './types'
import type { AcademicData } from './academic/types'
import type { DossierStatus } from '../dashboard/types'
import { validateAcademic } from './academic/academic-model'
import { reviewImport } from '../administracion/import-model'
import type { ImportBatch, ImportRow } from '../administracion/import-model'
import { expedientsApi, getStoredToken, isAutomatedTest, isBackendSyncEnabled } from '../../services/api'
import { useAuth } from '../auth/auth-context'
import { summariesToDossiers } from './backend-mapper'

/** Consulta `/expedients/search` (una sola petición). Lanza si el servidor no responde. */
async function fetchBackendDossiers() {
  return summariesToDossiers(await expedientsApi.search())
}

const schoolIdMap: Record<string, number> = {
  'Administración': 1,
  'Economía': 2,
  'Educación': 3,
  'Ingeniería Civil': 4,
  'Ingeniería de Sistemas': 5,
}

const modalityIdMap: Record<string, number> = {
  'Tesis': 1,
  'Artículo de investigación': 2,
}

const statusIdMap: Record<string, number> = {
  'Registrado': 1,
  'En trámite': 2,
  'Observado': 3,
  'Sustentado': 4,
  'Completado': 5,
}

export function DossierProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState(readDossiers)
  const [storageWarning, setStorageWarning] = useState(false)
  const { state: auth } = useAuth()
  // Solo se consulta con sesión iniciada y un token real; las sesiones de demostración se quedan con datos locales.
  const canSync = isBackendSyncEnabled() && auth.status === 'authenticated' && getStoredToken() !== null
  const [fetchStatus, setSyncStatus] = useState<SyncStatus>('loading')
  const syncStatus: SyncStatus = canSync ? fetchStatus : 'local'
  const [syncSkipped, setSyncSkipped] = useState(0)
  const [attempt, setAttempt] = useState(0)

  // Consulta el backend. Sin conexión se conservan los datos locales y se informa.
  useEffect(() => {
    if (!canSync) return
    let active = true
    fetchBackendDossiers()
      .then(({ records: fetched, skipped }) => {
        if (!active) return
        setSyncSkipped(skipped)
        // Servidor sin ningún expediente: se conservan los datos de demostración.
        if (!fetched.length && !skipped) { setSyncStatus('local'); return }
        setRecords(fetched)
        setSyncStatus('synced')
      })
      .catch(() => { if (active) setSyncStatus('offline') })
    return () => { active = false }
  }, [attempt, canSync])

  function retrySync() {
    setSyncStatus('loading')
    setAttempt((current) => current + 1)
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

    if (!isAutomatedTest()) {
      void (async () => {
        try {
          if (data.advisor?.teacherId) {
            const rawTeacherId = Number(data.advisor.teacherId.replace(/\D+/g, ''))
            const resNumber =
              data.resolutions.find((r) => r.id === data.advisor?.resolutionId)?.number || 'RESOL-ASESOR'
            await expedientsApi
              .updateAdvisor(id, {
                teacherId: rawTeacherId,
                resolutionNumber: resNumber,
                assignedAt: record.openedAt || today(),
              })
              .catch((err) => console.warn('[DossierProvider] Error updateAdvisor:', err))
          }
          if (data.jury?.members && data.jury.members.length === 3) {
            const resNumber =
              data.resolutions.find((r) => r.id === data.jury?.resolutionId)?.number || 'RESOL-JURADO'
            await expedientsApi
              .updateJury(id, {
                resolutionNumber: resNumber,
                members: data.jury.members.map((m) => ({
                  teacherId: Number(m.teacherId.replace(/\D+/g, '')),
                  role: m.role,
                })),
              })
              .catch((err) => console.warn('[DossierProvider] Error updateJury:', err))
          }
          if (data.defense?.date && data.defense.result) {
            await expedientsApi
              .updateDefense(id, {
                defenseDate: data.defense.date,
                result: data.defense.result,
              })
              .catch((err) => console.warn('[DossierProvider] Error updateDefense:', err))
          }
        } catch (err) {
          console.warn('[DossierProvider] Error en sincronización académica:', err)
        }
      })()
    }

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

    if (!isAutomatedTest()) {
      void (async () => {
        try {
          const payload = {
            number: record.id,
            startDate: record.openedAt,
            degree: record.degree || 'Título profesional',
            modalityId: modalityIdMap[record.modality] || 1,
            statusId: statusIdMap[record.status] || 1,
            observations: record.observations || '',
            graduate: {
              fullName: record.graduate,
              documentNumber: record.studentCode?.match(/^\d+$/) ? record.studentCode : null,
              studentCode: record.studentCode || null,
              schoolId: schoolIdMap[record.school] || 5,
              academicProgram: record.program || null,
            },
            research: record.research ? { title: record.research } : null,
          }
          if (previousId) {
            await expedientsApi.update(previousId, payload)
          } else {
            await expedientsApi.create(payload)
          }
        } catch (err) {
          console.warn('[DossierProvider] Error al guardar expediente en backend:', err)
        }
      })()
    }

    return { ok: true, id: record.id }
  }

  async function updateStatus(
    id: string,
    nextStatus: DossierStatus,
    observations?: string
  ): Promise<SaveResult> {
    const previous = records.find((record) => record.id === id)
    if (!previous) return { ok: false, message: 'El expediente ya no está disponible.' }
    if (!statuses.includes(nextStatus)) return { ok: false, message: 'Estado inválido.' }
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

    let backendSynced = false
    let backendNote: string | undefined = undefined
    if (!isAutomatedTest()) {
      try {
        await expedientsApi.updateStatus(id, nextStatus, observations)
        backendSynced = true
        backendNote = undefined
      } catch (err: unknown) {
        backendSynced = false
        const msg = err instanceof Error ? err.message : String(err)
        backendNote = `Guardado en sesión local. Para sincronizar en la base de datos se requiere autenticación con Google institucional (@unsa.edu.pe): ${msg}`
      }
    }

    return { ok: true, id, backendSynced, backendNote }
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

  return <DossierContext.Provider value={{ records, storageWarning, syncStatus, syncSkipped, retrySync, save, updateStatus, saveAcademic, importRecords }}>{children}</DossierContext.Provider>
}
