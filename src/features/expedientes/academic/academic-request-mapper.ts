import type {
  AcademicAdvisorInput,
  AcademicJuryInput,
  AcademicRequest,
} from '../api/academic-types'
import type { ExpedientAdvisor, ExpedientDetail, ExpedientJuryMember } from '../api/api-types'

export function resolutionClientId(id: number): string {
  return `resolution-${id}`
}

function optionalResolutionClientId(id: number | null): string | null {
  return id === null ? null : resolutionClientId(id)
}

function advisorInput(advisor: ExpedientAdvisor): AcademicAdvisorInput {
  return {
    id: advisor.id,
    teacherId: advisor.teacherId,
    resolutionClientId: optionalResolutionClientId(advisor.resolutionId),
    assignedAt: advisor.assignedAt,
  }
}

function juryInput(member: ExpedientJuryMember): AcademicJuryInput {
  return {
    id: member.id,
    teacherId: member.teacherId,
    role: member.role,
    resolutionClientId: optionalResolutionClientId(member.resolutionId),
  }
}

export function academicRequestFromDetail(detail: ExpedientDetail): AcademicRequest {
  return {
    resolutions: detail.resolutions.map((item) => ({
      id: item.id,
      clientId: resolutionClientId(item.id),
      number: item.number,
      date: item.date,
      type: item.type,
    })),
    advisor: detail.advisor ? advisorInput(detail.advisor) : null,
    jury: detail.jury.length ? detail.jury.map(juryInput) : null,
    draws: detail.draws.map((item) => ({
      id: item.id,
      date: item.date ?? '',
      resolutionClientId: optionalResolutionClientId(item.resolutionId),
      teacherIds: item.teachers.map((teacher) => teacher.teacherId),
    })),
    defense: detail.defense?.date
      ? { date: detail.defense.date, result: detail.defense.result }
      : null,
  }
}

export function withAdvisor(
  detail: ExpedientDetail,
  advisor: AcademicAdvisorInput | null
): AcademicRequest {
  return { ...academicRequestFromDetail(detail), advisor }
}

export function withJury(
  detail: ExpedientDetail,
  jury: AcademicJuryInput[] | null
): AcademicRequest {
  return { ...academicRequestFromDetail(detail), jury }
}
