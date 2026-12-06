import { api } from '../../../shared/api/config'
import { ApiError, get } from '../../../shared/api/http-client'
import type { TeacherDirectoryItem, TeacherHistoryResponse, TeacherResponse } from './teacher-types'

export async function getTeacherDirectory(signal?: AbortSignal): Promise<TeacherDirectoryItem[]> {
  const endpoint = api.teachersList()
  try {
    return await get<TeacherDirectoryItem[]>(`${endpoint}/directory`, signal)
  } catch (error) {
    // En una versión anterior, esta URL puede coincidir con /teachers/{id}.
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 400)) throw error
    return get<TeacherResponse[]>(endpoint, signal)
  }
}

export function getTeacher(id: number | string, signal?: AbortSignal): Promise<TeacherResponse> {
  return get<TeacherResponse>(api.teacher(id), signal)
}

export function getTeacherHistory(id: number | string, signal?: AbortSignal): Promise<TeacherHistoryResponse[]> {
  return get<TeacherHistoryResponse[]>(api.teacherHistory(id), signal)
}
