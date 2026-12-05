import { useCallback, useEffect, useState } from 'react'
import { ApiError, NetworkError } from '../../../shared/api/http-client'
import { getTeacher, getTeacherDirectory, getTeacherHistory } from './docentes-service'
import { mapApiHistoryToItems } from '../teacher-history'
import type { TeacherDirectoryItem, TeacherResponse } from './teacher-types'
import type { TeacherHistoryItem } from '../teacher-history'

function teachersErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof NetworkError) return 'No se pudo conectar con el servidor.'
  return 'No se pudo cargar la información de docentes.'
}

export function useTeacherDirectory(enabled: boolean) {
  const [teachers, setTeachers] = useState<TeacherDirectoryItem[]>([])
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const reload = useCallback(() => {
    if (!enabled) return
    setLoading(true)
    setError('')
    setAttempt((current) => current + 1)
  }, [enabled])

  useEffect(() => {
    if (!enabled) return

    const controller = new AbortController()

    void (async () => {
      try {
        const list = await getTeacherDirectory(controller.signal)
        if (!controller.signal.aborted) {
          setTeachers(list)
        }
      } catch (cause: unknown) {
        if (!controller.signal.aborted) {
          setError(teachersErrorMessage(cause))
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    })()

    return () => controller.abort()
  }, [enabled, attempt])

  return { teachers, loading: enabled ? loading : false, error: enabled ? error : '', reload }
}

export function useTeacherDetail(id: number | string, enabled: boolean = true) {
  const [teacher, setTeacher] = useState<TeacherResponse | null>(null)
  const [history, setHistory] = useState<TeacherHistoryItem[]>([])
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const reload = useCallback(() => {
    if (!enabled) return
    setLoading(true)
    setError('')
    setNotFound(false)
    setAttempt((current) => current + 1)
  }, [enabled])

  useEffect(() => {
    if (!enabled || !id) return

    const controller = new AbortController()

    void (async () => {
      try {
        const [teacherRes, apiHistory] = await Promise.all([
          getTeacher(id, controller.signal),
          getTeacherHistory(id, controller.signal),
        ])

        if (!controller.signal.aborted) {
          setTeacher(teacherRes)
          setHistory(mapApiHistoryToItems(apiHistory))
          setNotFound(false)
        }
      } catch (cause: unknown) {
        if (!controller.signal.aborted) {
          if (cause instanceof ApiError && cause.status === 404) {
            setNotFound(true)
          } else {
            setError(teachersErrorMessage(cause))
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    })()

    return () => controller.abort()
  }, [id, enabled, attempt])

  const active = enabled && Boolean(id)
  return {
    teacher,
    history,
    loading: active ? loading : false,
    error: active ? error : '',
    notFound: active ? notFound : false,
    reload,
  }
}
