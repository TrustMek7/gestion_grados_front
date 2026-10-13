import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { mockUser } from '../auth/mock-session'
import { DossierContext } from './dossier-context'
import type { SaveResult } from './dossier-context'
import { readDossiers, sanitizeDossier, statuses, storageKey, today, validateDossier } from './dossier-model'
import type { Dossier, DossierInput } from './types'
import type { AcademicData } from './academic/types'
import type { DossierStatus } from '../dashboard/types'
import { validateAcademic } from './academic/academic-model'
import { reviewImport } from '../administracion/import-model'
import type { ImportBatch, ImportRow } from '../administracion/import-model'
import { expedientsApi, isAutomatedTest } from '../../services/api'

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

  useEffect(() => {
    if (isAutomatedTest()) return
    let mounted = true
    async function syncBackend() {
      try {
        const list = await expedientsApi.list()
        if (!mounted || !list || !list.length) return
        const details = await Promise.all(
          list.map(async (item) => {
            try {
              const res = await expedientsApi.detail(item.number || item.id)
              const s = res?.summary || item
              const academic: AcademicData = {
                resolutions: (res?.resolutions || []).map((r) => ({
                  id: String(r.id),
                  number: r.number,
                  date: r.date || s.startDate,
                  type: (r.type as 'Asesor' | 'Jurado' | 'Sorteo' | 'Otro') || 'Otro',
                  description: '',
                })),
                advisor: res?.advisor
                  ? {
                      teacherId: `DOC-${String(res.advisor.teacherId).padStart(3, '0')}`,
                      resolutionId: res.advisor.resolutionId ? String(res.advisor.resolutionId) : '',
                    }
                  : undefined,
                jury: res?.jury && res.jury.length
                  ? {
                      members: res.jury.map((j) => ({
                        role: j.role as 'Presidente' | 'Secretario' | 'Vocal' | 'Accesitario',
                        teacherId: `DOC-${String(j.teacherId).padStart(3, '0')}`,
                      })),
                      resolutionId: res.jury[0]?.resolutionId ? String(res.jury[0].resolutionId) : '',
                    }
                  : undefined,
                draws: (res?.draws || []).map((d) => ({
                  id: String(d.id),
                  date: d.date || s.startDate,
                  teacherIds: (d.teachers || []).map((t) => `DOC-${String(t.id).padStart(3, '0')}`),
                  resolutionId: d.resolutionId ? String(d.resolutionId) : '',
                })),
                defense: res?.defense
                  ? {
                      date: res.defense.date || '',
                      result: (res.defense.result as 'Pendiente' | 'Aprobado' | 'Desaprobado') || 'Pendiente',
                      notes: '',
                    }
                  : undefined,
              }
              const mapped: Dossier = {
                id: s.number,
                graduate: s.graduateName || res?.graduate?.fullName || 'Graduando',
                studentCode: s.documentNumber || s.studentCode || res?.graduate?.documentNumber || `COD-${s.graduateId}`,
                school: s.schoolName || res?.graduate?.schoolName || 'Ingeniería de Sistemas',
                program: s.academicProgram || res?.graduate?.academicProgram || '',
                degree: 'Título profesional',
                modality: (s.modalityName as 'Tesis' | 'Artículo de investigación') || 'Tesis',
                status: (s.statusName as DossierStatus) || 'En trámite',
                openedAt: s.startDate,
                updatedAt: s.updatedAt ? s.updatedAt.slice(0, 10) : today(),
                updatedAtTime: s.updatedAt || new Date().toISOString(),
                updatedBy: s.updatedByName || s.createdByName || 'Servidor Backend',
                research: s.researchTitle || res?.research?.title || 'Trabajo de investigación',
                observations: s.observations || (s.statusName === 'Observado' ? 'Pendiente de subsanación de requisitos reglamentarios.' : ''),
                defenseAt: s.defenseDate ?? res?.defense?.date ?? undefined,
                defenseResult: (s.defenseResult as 'Pendiente' | 'Aprobado' | 'Desaprobado') ?? (res?.defense?.result as 'Pendiente' | 'Aprobado' | 'Desaprobado') ?? undefined,
                academic,
              }
              return sanitizeDossier(mapped)
            } catch {
              const mapped: Dossier = {
                id: item.number,
                graduate: item.graduateName || 'Graduando',
                studentCode: item.documentNumber || item.studentCode || `COD-${item.graduateId}`,
                school: item.schoolName || 'Ingeniería de Sistemas',
                program: item.academicProgram || '',
                degree: 'Título profesional',
                modality: (item.modalityName as 'Tesis' | 'Artículo de investigación') || 'Tesis',
                status: (item.statusName as DossierStatus) || 'En trámite',
                openedAt: item.startDate,
                updatedAt: item.updatedAt ? item.updatedAt.slice(0, 10) : today(),
                updatedAtTime: item.updatedAt || new Date().toISOString(),
                updatedBy: item.updatedByName || item.createdByName || 'Servidor Backend',
                research: item.researchTitle || 'Trabajo de investigación',
                observations: item.observations || (item.statusName === 'Observado' ? 'Pendiente de subsanación de requisitos reglamentarios.' : ''),
                defenseAt: item.defenseDate ?? undefined,
                defenseResult: (item.defenseResult as 'Pendiente' | 'Aprobado' | 'Desaprobado') ?? undefined,
              }
              return sanitizeDossier(mapped)
            }
          })
        )
        const valid = details.filter((d): d is Dossier => d !== null)
        if (valid.length && mounted) {
          setRecords(valid)
        }
      } catch {
        /* Backend desconectado: mantiene datos locales */
      }
    }
    void syncBackend()
    return () => { mounted = false }
  }, [])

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

  return (
    <DossierContext.Provider value={{ records, storageWarning, save, updateStatus, saveAcademic, importRecords }}>
      {children}
    </DossierContext.Provider>
  )
}
