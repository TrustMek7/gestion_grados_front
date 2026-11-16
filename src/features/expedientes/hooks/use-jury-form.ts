import { useState } from 'react'
import { withJury } from '../academic/academic-request-mapper'
import { JURY_ROLES } from '../api/academic-types'
import type { AcademicJuryInput, AcademicRequest, JuryRole } from '../api/academic-types'
import type { ExpedientDetail } from '../api/api-types'

export interface JuryDraft {
  key: string
  id: number | null
  teacherId: number | ''
  role: JuryRole
  resolutionClientId: string
  newResolutionNumber: string
  newResolutionDate: string
  newResolutionType: string
}

function fromDetail(detail: ExpedientDetail): JuryDraft[] {
  return detail.jury.map((member) => ({
    key: `member-${member.id}`,
    id: member.id,
    teacherId: member.teacherId,
    role: member.role,
    resolutionClientId: member.resolutionId ? `resolution-${member.resolutionId}` : '',
    newResolutionNumber: '',
    newResolutionDate: '',
    newResolutionType: '',
  }))
}

function nextRole(members: JuryDraft[]): JuryRole {
  const used = new Set(members.map((member) => member.role))
  return JURY_ROLES.find((role) => !used.has(role)) ?? 'VOCAL'
}

function validate(members: JuryDraft[]): string[] {
  const errors: string[] = []
  if (members.some((member) => member.teacherId === '')) {
    errors.push('Selecciona un docente en cada integrante del jurado.')
  }
  if (members.some((member) => member.resolutionClientId === 'new-resolution' && !member.newResolutionNumber.trim())) {
    errors.push('Completa el número de la resolución nueva de cada integrante que la crea.')
  }
  const teacherIds = members.filter((member) => member.teacherId !== '').map((member) => member.teacherId)
  if (new Set(teacherIds).size !== teacherIds.length) {
    errors.push('No se puede repetir el mismo docente en el jurado.')
  }
  const roles = members.map((member) => member.role)
  if (new Set(roles).size !== roles.length) {
    errors.push('No se puede repetir el mismo cargo en el jurado.')
  }
  return errors
}

function toInput(member: JuryDraft, detail: ExpedientDetail): AcademicJuryInput {
  // Un cambio de docente/cargo recrea la asignación: evita UNIQUE inmediata al intercambiar.
  const saved = detail.jury.find((item) => item.teacherId === member.teacherId && item.role === member.role)
  return {
    id: saved?.id ?? null,
    teacherId: Number(member.teacherId),
    role: member.role,
    resolutionClientId: member.resolutionClientId || null,
  }
}

export function useJuryForm(detail: ExpedientDetail) {
  const [members, setMembers] = useState<JuryDraft[]>(() => fromDetail(detail))
  const add = () => {
    setMembers((current) => [...current, {
      key: crypto.randomUUID(),
      id: null,
      teacherId: '',
      role: nextRole(current),
      resolutionClientId: '',
      newResolutionNumber: '',
      newResolutionDate: '',
      newResolutionType: '',
    }])
  }
  const remove = (key: string) => setMembers((current) => current.filter((member) => member.key !== key))
  const update = (key: string, patch: Partial<JuryDraft>) => {
    setMembers((current) => current.map((member) => (member.key === key ? { ...member, ...patch } : member)))
  }
  const validation = validate(members)
  const isValid = validation.length === 0
  const toRequest = (current: ExpedientDetail): AcademicRequest => {
    const request = withJury(current, members.length ? members.map((member) => toInput(member, current)) : null)
    members.forEach((member) => {
      if (member.resolutionClientId !== 'new-resolution') return
      const clientId = `new-jury-${member.key}`
      request.resolutions.push({
        id: null,
        clientId,
        number: member.newResolutionNumber.trim(),
        date: member.newResolutionDate || null,
        type: member.newResolutionType.trim() || null,
      })
      const input = request.jury?.[members.findIndex((item) => item.key === member.key)]
      if (input) input.resolutionClientId = clientId
    })
    return request
  }
  return { members, add, remove, update, validation, isValid, toRequest }
}
