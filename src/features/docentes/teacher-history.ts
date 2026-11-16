import { academicData } from '../expedientes/academic/academic-model'
import type { Dossier } from '../expedientes/types'

export interface TeacherHistoryItem {
  record: {
    id: string
    graduate: string
    research: string
    school: string
    status: string
  }
  role: string
  resolution?: {
    id: number
    number: string
    date: string
  }
  participation: string
}

export interface MockTeacher {
  id: string
  name: string
  school: string
}

export function teacherHistory(records: Dossier[], teacherId: string): TeacherHistoryItem[] {
  return records.flatMap((record) => {
    const data = academicData(record)
    const roles = [
      ...(data.advisor?.teacherId === teacherId ? [{ role: 'Asesor', resolutionId: data.advisor.resolutionId }] : []),
      ...(data.jury?.members.filter((member) => member.teacherId === teacherId).map((member) => ({ role: member.role, resolutionId: data.jury!.resolutionId })) ?? []),
    ]
    return roles.map((participation) => ({
      record: {
        id: record.id,
        graduate: record.graduate,
        research: record.research,
        school: record.school,
        status: record.status,
      },
      role: participation.role,
      resolution: data.resolutions.find((item) => item.id === participation.resolutionId) as { id: number; number: string; date: string } | undefined,
      participation: participation.role,
    }))
  }).sort((a, b) => {
    const dateA = a.resolution?.date ?? ''
    const dateB = b.resolution?.date ?? ''
    if (dateB !== dateA) return dateB.localeCompare(dateA)
    return a.record.id.localeCompare(b.record.id)
  })
}

export function mapApiHistoryToItems(history: {
  expedientId: number
  expedientNumber: string
  graduateName: string
  researchTitle: string
  schoolName: string
  participation: string
  resolutionId: number | null
  resolutionNumber: string | null
  resolutionDate: string | null
  statusName: string
}[]): TeacherHistoryItem[] {
  return history.map((item) => ({
    record: {
      id: item.expedientNumber,
      graduate: item.graduateName,
      research: item.researchTitle,
      school: item.schoolName,
      status: item.statusName,
    },
    role: item.participation,
    resolution: item.resolutionId ? {
      id: item.resolutionId,
      number: item.resolutionNumber ?? '',
      date: item.resolutionDate ?? '',
    } : undefined,
    participation: item.participation,
  })).sort((a, b) => {
    const dateA = a.resolution?.date ?? ''
    const dateB = b.resolution?.date ?? ''
    if (dateB !== dateA) return dateB.localeCompare(dateA)
    return a.record.id.localeCompare(b.record.id)
  })
}