import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { AcademicPreservationError } from '../academic/academic-request-mapper'
import { replaceAcademic } from '../api/academic-service'
import { getExpedientDetail, getVersionedExpedientDetail } from '../api/expedients-service'
import type { AcademicRequest } from '../api/academic-types'
import type { ExpedientDetail } from '../api/api-types'

type AcademicSection = 'advisor' | 'jury' | 'draws' | 'defense'
const changedMessage = 'Esta sección cambió en el servidor. Recarga el expediente antes de guardar; tu borrador se conserva y no se aplicó ningún reemplazo.'
const pending = new Set<number>()
const listeners = new Map<number, Set<() => void>>()
function notify(id: number) { listeners.get(id)?.forEach((listener) => listener()) }

export function useAcademicSave(
  backendId: number,
  baseline: ExpedientDetail,
  section: AcademicSection,
  onSaved: (detail: ExpedientDetail) => void
) {
  // La base pertenece al borrador, no al último render provocado por otra sección.
  const sectionBaseline = useRef(baseline[section])
  const subscribe = useCallback((listener: () => void) => {
    const group = listeners.get(backendId) ?? new Set<() => void>()
    listeners.set(backendId, group)
    group.add(listener)
    return () => {
      group.delete(listener)
      if (group.size === 0) listeners.delete(backendId)
    }
  }, [backendId])
  const saving = useSyncExternalStore(subscribe, () => pending.has(backendId), () => false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const save = useCallback(async (buildRequest: (latest: ExpedientDetail) => AcademicRequest, message: string) => {
    if (pending.has(backendId)) return false
    pending.add(backendId)
    notify(backendId)
    setError('')
    setSuccess('')
    setFieldErrors({})
    try {
      // /academic reemplaza todo el agregado. Conservar las otras secciones más recientes;
      // If-Match con el ETag de esta lectura cierra la carrera entre GET y PUT.
      const { detail: latest, etag } = await getVersionedExpedientDetail(backendId)
      if (latest.summary.id !== backendId) throw new Error('Detalle de otro expediente')
      if (JSON.stringify(latest[section]) !== JSON.stringify(sectionBaseline.current)) {
        setError(changedMessage)
        return false
      }
      const response = await replaceAcademic(backendId, buildRequest(latest), undefined, etag)
      let saved = response
      let refreshFailed = false
      try {
        saved = await getExpedientDetail(backendId)
        if (saved.summary.id !== backendId) throw new Error('Detalle de otro expediente')
      } catch {
        // The PUT succeeded. Keep its canonical body visible but clearly report
        // that a second-session refresh could not be confirmed.
        saved = response
        refreshFailed = true
        setError(`${message} El servidor aceptó el cambio, pero no se pudo recargar el detalle. Los datos mostrados provienen de la respuesta de guardado; vuelve a cargar para confirmar el estado actual.`)
      }
      sectionBaseline.current = saved[section]
      onSaved(saved)
      if (!refreshFailed) setSuccess(message)
      return true
    } catch (cause: unknown) {
      if (cause instanceof AcademicPreservationError) {
        setError(cause.message)
      } else if (cause instanceof ApiError && cause.status === 412) {
        setError(changedMessage)
      } else if (cause instanceof ApiError) {
        setError(cause.message)
        setFieldErrors(cause.validationErrors)
      } else if (cause instanceof NetworkError) {
        setError('No se pudo conectar con el servidor.')
      } else {
        setError('No se pudieron guardar los cambios.')
      }
      return false
    } finally {
      pending.delete(backendId)
      notify(backendId)
    }
  }, [backendId, section, onSaved])

  return { save, saving, error, success, fieldErrors }
}
