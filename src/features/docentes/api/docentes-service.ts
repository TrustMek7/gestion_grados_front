import { api } from '../../../shared/api/config'
import { get } from '../../../shared/api/http-client'
import type { CatalogTeacherResponse, TeacherHistoryResponse, TeacherResponse } from './teacher-types'

export function getTeachers(signal?: AbortSignal): Promise<TeacherResponse[]> {
  return get<TeacherResponse[]>(api.teachersList(), signal)
}

export function getTeacher(id: number | string, signal?: AbortSignal): Promise<TeacherResponse> {
  return get<TeacherResponse>(api.teacher(id), signal)
}

export function getCatalogTeachers(signal?: AbortSignal): Promise<CatalogTeacherResponse[]> {
  return get<CatalogTeacherResponse[]>(api.teachers(), signal)
}

export function getTeacherHistory(id: number | string, signal?: AbortSignal): Promise<TeacherHistoryResponse[]> {
  return get<TeacherHistoryResponse[]>(api.teacherHistory(id), signal)
}
