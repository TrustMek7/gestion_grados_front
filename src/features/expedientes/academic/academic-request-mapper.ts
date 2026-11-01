import type {
  AcademicAdvisorInput,
  AcademicDefenseInput,
  AcademicDrawInput,
  AcademicJuryInput,
  AcademicRequest,
} from '../api/academic-types'
import type {
  ExpedientAdvisor,
  ExpedientDefense,
  ExpedientDetail,
  ExpedientDraw,
  ExpedientJuryMember,
} from '../api/api-types'

export class AcademicPreservationError extends Error {
  declare entity: 'draw' | 'defense'
  declare entityId: number | null

  constructor(message: string, entity: 'draw' | 'defense', entityId: number | null = null) {
    super(message)
    this.name = 'AcademicPreservationError'
    this.entity = entity
    this.entityId = entityId
  }
}

export function academicPreservationError(detail: ExpedientDetail): string | null {
  const draw = detail.draws.find((item) => !item.date)
  if (draw) {
    return `El sorteo #${draw.id} no tiene fecha registrada. Corrige la fecha antes de guardar; no se modificó ningún dato.`
  }
  if (detail.defense && !detail.defense.date) {
    return 'La sustentación registrada no tiene fecha. Corrige la fecha antes de guardar; no se modificó ningún dato.'
  }
  return null
}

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

function drawInput(draw: ExpedientDraw): AcademicDrawInput {
  if (!draw.date) {
    throw new AcademicPreservationError(
      `El sorteo #${draw.id} no tiene fecha registrada. Corrige la fecha antes de guardar; no se modificó ningún dato.`,
      'draw',
      draw.id
    )
  }
  return {
    id: draw.id,
    date: draw.date,
    resolutionClientId: optionalResolutionClientId(draw.resolutionId),
    teacherIds: draw.teachers.map((teacher) => teacher.teacherId),
  }
}

function defenseInput(defense: ExpedientDefense | null): AcademicDefenseInput | null {
  if (!defense) return null
  if (!defense.date) {
    throw new AcademicPreservationError(
      'La sustentación registrada no tiene fecha. Corrige la fecha antes de guardar; no se modificó ningún dato.',
      'defense'
    )
  }
  return { date: defense.date, result: defense.result }
}

export function academicRequestFromDetail(
  detail: ExpedientDetail,
  drawOverrides: readonly AcademicDrawInput[] = [],
  defenseOverride?: AcademicDefenseInput | null
): AcademicRequest {
  const overridesById = new Map(
    drawOverrides.flatMap((draw) => draw.id === null ? [] : [[draw.id, draw] as const])
  )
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
    draws: detail.draws.map((draw) => {
      const override = overridesById.get(draw.id)
      if (override) return override
      return drawInput(draw)
    }),
    defense: defenseOverride === undefined ? defenseInput(detail.defense) : defenseOverride,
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

export function withDraws(
  detail: ExpedientDetail,
  draws: AcademicDrawInput[]
): AcademicRequest {
  const keptIds = new Set(draws.map((draw) => draw.id))
  const keptDetail = { ...detail, draws: detail.draws.filter((draw) => keptIds.has(draw.id)) }
  return { ...academicRequestFromDetail(keptDetail, draws), draws }
}

export function withDefense(
  detail: ExpedientDetail,
  defense: import('../api/academic-types').AcademicDefenseInput | null
): AcademicRequest {
  return { ...academicRequestFromDetail(detail, [], defense), defense }
}
