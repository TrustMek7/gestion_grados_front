import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { mockUser } from '../auth/mock-session'
import { DossierContext } from './dossier-context'
import type { SaveResult, SyncStatus } from './dossier-context'
import { readDossiers, sanitizeDossier, statuses, storageKey, today, validateDossier } from './dossier-model'
import type { Dossier, DossierInput } from './types'
import type { AcademicData } from './academic/types'
import type { DossierStatus } from '../dashboard/types'
import { validateAcademic } from './academic/academic-model'
import { reviewImport } from '../administracion/import-model'
import type { ImportBatch, ImportRow } from '../administracion/import-model'
import { expedientsApi, isAutomatedTest } from '../../services/api'

/** Devuelve los expedientes del servidor, `null` si no tiene ninguno y lanza si no responde. */
async function fetchBackendDossiers(): Promise<Dossier[] | null> {
  const list = await expedientsApi.list()
  if (!list || !list.length) return null
  const details = await Promise.all(
    list.map(async (item) => {
      try {
        const { summary: s } = await expedientsApi.detail(item.id)
        return sanitizeDossier({
          id: s.number,
          graduate: s.graduateName || 'Graduando',
          studentCode: s.documentNumber || `COD-${s.graduateId}`,
          school: s.schoolName || 'Ingeniería de Sistemas',
          program: s.academicProgram || '',
          degree: 'Título profesional',
          modality: (s.modalityName as 'Tesis' | 'Artículo de investigación') || 'Tesis',
          status: (s.statusName as DossierStatus) || 'En trámite',
          openedAt: s.startDate,
          updatedAt: s.updatedAt ? s.updatedAt.slice(0, 10) : today(),
          updatedAtTime: s.updatedAt || new Date().toISOString(),
          updatedBy: 'Servidor Backend',
          research: s.researchTitle || 'Trabajo de investigación',
          observations: s.statusName === 'Observado' ? 'Pendiente de subsanación de requisitos reglamentarios.' : '',
          defenseAt: s.defenseDate ?? undefined,
          defenseResult: (s.defenseResult as 'Pendiente' | 'Aprobado' | 'Desaprobado') ?? undefined,
        } as Dossier)
      } catch {
        return null
      }
    })
  )
  return details.filter((d): d is Dossier => d !== null)
}

export function DossierProvider({ children }: { children: ReactNode }) {
  const [records, setRecords] = useState(readDossiers)
  const [storageWarning, setStorageWarning] = useState(false)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => isAutomatedTest() ? 'local' : 'loading')
  const [attempt, setAttempt] = useState(0)

  // Consulta el backend. Sin conexión se conservan los datos locales y se informa.
  useEffect(() => {
    if (isAutomatedTest()) return
    let active = true
    fetchBackendDossiers()
      .then((fetched) => {
        if (!active) return
        if (fetched === null) { setSyncStatus('local'); return }
        if (fetched.length) { setRecords(fetched); setSyncStatus('synced') } else setSyncStatus('offline')
      })
      .catch(() => { if (active) setSyncStatus('offline') })
    return () => { active = false }
  }, [attempt])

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
    const record: Dossier = { ...previous, academic: data, defenseAt: data.defense?.date, defenseResult: data.defense?.result,
      updatedAt: today(), updatedAtTime: new Date().toISOString(), updatedBy: mockUser.name }
    persist(records.map((item) => item.id === id ? record : item))
    return { ok: true, id }
  }

  function save(input: DossierInput, previousId?: string): SaveResult {
    const previous = records.find((item) => item.id === previousId)
    if (previousId && !previous) return { ok: false, message: 'El expediente ya no está disponible.' }
    const errors = validateDossier(input, records, previousId)
    if (Object.keys(errors).length) return { ok: false, message: Object.values(errors)[0]! }
    const record: Dossier = {
      ...previous, ...input, id: input.id.toUpperCase(), updatedAt: today(),
      updatedAtTime: new Date().toISOString(), updatedBy: mockUser.name,
    }
    const next = previous ? records.map((item) => item.id === previousId ? record : item) : [record, ...records]
    persist(next)
    return { ok: true, id: record.id }
  }

  function updateStatus(id: string, nextStatus: DossierStatus, observations?: string): SaveResult {
    const previous = records.find((record) => record.id === id)
    if (!previous) return { ok: false, message: 'El expediente ya no está disponible.' }
    if (!statuses.includes(nextStatus)) return { ok: false, message: 'Estado inválido.' }
    if (observations && observations.length > 500) return { ok: false, message: 'Las observaciones no pueden superar los 500 caracteres.' }
    const updated: Dossier = {
      ...previous,
      status: nextStatus,
      observations: observations !== undefined ? observations.trim() : previous.observations,
      updatedAt: today(),
      updatedAtTime: new Date().toISOString(),
      updatedBy: mockUser.name,
    }
    persist(records.map((item) => item.id === id ? updated : item))
    return { ok: true, id }
  }

  function importRecords(rows: ImportRow[], file: string): ImportBatch | null {
    const reviewed = reviewImport(rows, records)
    const valid = reviewed.filter((row) => !row.errors.length)
    if (!valid.length) return null
    const batch: ImportBatch = { id: crypto.randomUUID(), file, date: new Date().toISOString(), user: mockUser.name,
      total: rows.length, accepted: valid.length, rejected: rows.length - valid.length, observed: valid.filter((row) => row.warnings.length).length }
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

  return <DossierContext.Provider value={{ records, storageWarning, syncStatus, retrySync, save, updateStatus, saveAcademic, importRecords }}>{children}</DossierContext.Provider>
}
