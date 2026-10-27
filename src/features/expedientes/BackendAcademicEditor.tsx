import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Plus, Save, Trash2 } from 'lucide-react'
import { ApiError, catalogsApi, expedientsApi } from '../../services/api'
import type { BackendAcademicRequest, BackendExpedientDetail } from '../../services/api'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'

type Teacher = { id: number; fullName: string }
type Status = { id: number; name: string; active?: boolean }

const juryRoles = ['PRESIDENTE', 'SECRETARIO', 'VOCAL', 'ACCESITARIO'] as const
type JuryRole = typeof juryRoles[number]

function resolutionClientId(id: number) {
  return `resolution-${id}`
}

function requestFromDetail(detail: BackendExpedientDetail): BackendAcademicRequest {
  const resolutions = detail.resolutions.map((item) => ({
    id: item.id,
    clientId: resolutionClientId(item.id),
    number: item.number,
    date: item.date,
    type: item.type,
  }))
  const clientIds = new Map(resolutions.map((item) => [item.id, item.clientId]))
  const clientIdFor = (id: number | null) => id === null ? null : clientIds.get(id) ?? null
  return {
    resolutions,
    advisor: detail.advisor ? {
      id: detail.advisor.id,
      teacherId: detail.advisor.teacherId,
      resolutionClientId: clientIdFor(detail.advisor.resolutionId),
      assignedAt: detail.advisor.assignedAt,
    } : null,
    jury: detail.jury.length ? detail.jury.map((item) => ({
      id: item.id,
      teacherId: item.teacherId,
      role: item.role,
      resolutionClientId: clientIdFor(item.resolutionId),
    })) : null,
    draws: detail.draws.map((item) => ({
      id: item.id,
      date: item.date ?? '',
      resolutionClientId: clientIdFor(item.resolutionId),
      teacherIds: item.teachers.map((teacher) => teacher.teacherId),
    })),
    defense: detail.defense?.date ? {
      date: detail.defense.date,
      result: detail.defense.result,
    } : null,
  }
}

function messageFrom(error: unknown) {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor. Intenta nuevamente.'
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block min-w-0 text-xs font-medium text-muted">{label}<span className="mt-1.5 block">{children}</span></label>
}

const inputClass = 'min-h-11 w-full rounded-lg border border-outline bg-white px-3 py-2 text-sm text-ink'

function TeacherSelect({ label, value, teachers, onChange }: {
  label: string
  value: number | ''
  teachers: Teacher[]
  onChange: (value: number | '') => void
}) {
  return <Field label={label}>
    <select className={inputClass} required value={value} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : '')}>
      <option value="">Selecciona un docente</option>
      {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.fullName}</option>)}
    </select>
  </Field>
}

function ResolutionSelect({ value, resolutions, onChange }: {
  value: string | null
  resolutions: BackendAcademicRequest['resolutions']
  onChange: (value: string | null) => void
}) {
  return <Field label="Resolución asociada (opcional)">
    <select className={inputClass} value={value ?? ''} onChange={(event) => onChange(event.target.value || null)}>
      <option value="">Sin resolución asociada</option>
      {resolutions.map((resolution) => <option key={resolution.clientId} value={resolution.clientId}>{resolution.number || 'Nueva resolución sin número'}</option>)}
    </select>
  </Field>
}

export function BackendAcademicEditor({ expedientId, detail, onSaved }: {
  expedientId: number
  detail: BackendExpedientDetail
  onSaved: (detail: BackendExpedientDetail) => void
}) {
  const [data, setData] = useState(() => requestFromDetail(detail))
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [catalogError, setCatalogError] = useState('')
  const [loadingTeachers, setLoadingTeachers] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true
    void catalogsApi.getTeachers().then((items) => {
      if (active) {
        setTeachers(items)
        setCatalogError('')
      }
    }).catch((cause: unknown) => {
      if (active) setCatalogError(messageFrom(cause))
    }).finally(() => {
      if (active) setLoadingTeachers(false)
    })
    return () => { active = false }
  }, [])

  function addResolution() {
    setData((current) => ({
      ...current,
      resolutions: [...current.resolutions, {
        clientId: `new-${crypto.randomUUID()}`,
        number: '',
        date: null,
        type: '',
      }],
    }))
  }

  function updateResolution(index: number, patch: Partial<BackendAcademicRequest['resolutions'][number]>) {
    setData((current) => ({
      ...current,
      resolutions: current.resolutions.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }))
  }

  function removeResolution(clientId: string) {
    setData((current) => ({
      ...current,
      resolutions: current.resolutions.filter((item) => item.clientId !== clientId),
      advisor: current.advisor?.resolutionClientId === clientId
        ? { ...current.advisor, resolutionClientId: null }
        : current.advisor,
      jury: current.jury?.map((item) => item.resolutionClientId === clientId
        ? { ...item, resolutionClientId: null }
        : item) ?? null,
      draws: current.draws.map((item) => item.resolutionClientId === clientId
        ? { ...item, resolutionClientId: null }
        : item),
    }))
  }

  function updateAdvisor(patch: Partial<NonNullable<BackendAcademicRequest['advisor']>>) {
    setData((current) => ({
      ...current,
      advisor: { id: current.advisor?.id, teacherId: current.advisor?.teacherId ?? 0, resolutionClientId: current.advisor?.resolutionClientId ?? null, assignedAt: current.advisor?.assignedAt ?? null, ...patch },
    }))
  }

  function updateJury(index: number, patch: Partial<NonNullable<BackendAcademicRequest['jury']>[number]>) {
    setData((current) => ({
      ...current,
      jury: (current.jury ?? []).map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }))
  }

  function addJuryMember() {
    setData((current) => ({
      ...current,
      jury: [...(current.jury ?? []), { teacherId: 0, role: 'VOCAL', resolutionClientId: null }],
    }))
  }

  function updateDraw(index: number, patch: Partial<BackendAcademicRequest['draws'][number]>) {
    setData((current) => ({
      ...current,
      draws: current.draws.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }))
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSubmitting(true)
    try {
      const saved = await expedientsApi.replaceAcademic(expedientId, data)
      setData(requestFromDetail(saved))
      onSaved(saved)
      setSuccess('Resoluciones y relaciones académicas guardadas en el servidor.')
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSubmitting(false)
    }
  }

  return <form onSubmit={save} className="space-y-6">
    {catalogError && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">No se pudo cargar el catálogo de docentes. {catalogError}</p>}
    {loadingTeachers && <p role="status" className="rounded-lg bg-canvas p-4 text-sm text-muted">Cargando docentes…</p>}
    {error && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{error}</p>}
    {success && <p role="status" className="rounded-lg bg-success-soft p-4 text-sm text-success">{success}</p>}

    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Resoluciones</h2><p className="mt-1 text-xs text-muted">Los archivos existentes se conservan; el contrato actual no permite subir o cambiar archivos.</p></div><Button type="button" variant="secondary" onClick={addResolution}><Plus size={16} aria-hidden="true" />Agregar resolución</Button></div>
      {data.resolutions.map((resolution, index) => <div key={resolution.clientId} className="grid gap-3 rounded-lg border border-outline p-4 sm:grid-cols-2">
        <Field label="Número"><input className={inputClass} required maxLength={100} value={resolution.number} onChange={(event) => updateResolution(index, { number: event.target.value })} /></Field>
        <Field label="Fecha"><input className={inputClass} type="date" value={resolution.date ?? ''} onChange={(event) => updateResolution(index, { date: event.target.value || null })} /></Field>
        <Field label="Tipo"><input className={inputClass} maxLength={50} value={resolution.type ?? ''} onChange={(event) => updateResolution(index, { type: event.target.value || null })} /></Field>
        <div className="flex items-end justify-between gap-3"><p className="break-all text-xs text-muted">{(resolution.id ? detail.resolutions.find((item) => item.id === resolution.id)?.fileUrl : null) || 'Sin archivo asociado'}</p><Button type="button" variant="ghost" aria-label={`Quitar resolución ${resolution.number || index + 1}`} onClick={() => removeResolution(resolution.clientId)}><Trash2 size={16} aria-hidden="true" />Quitar</Button></div>
      </div>)}
      {!data.resolutions.length && <p className="text-sm text-muted">No hay resoluciones. Puedes agregarlas aquí.</p>}
    </Card>

    <Card className="space-y-5 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Asesor</h2>
      {data.advisor ? <div className="grid gap-4 sm:grid-cols-2">
        <TeacherSelect label="Docente asesor" value={data.advisor.teacherId || ''} teachers={teachers} onChange={(teacherId) => updateAdvisor({ teacherId: teacherId || 0 })} />
        <ResolutionSelect value={data.advisor.resolutionClientId} resolutions={data.resolutions} onChange={(resolutionClientId) => updateAdvisor({ resolutionClientId })} />
        <Field label="Fecha de designación"><input className={inputClass} type="date" value={data.advisor.assignedAt ?? ''} onChange={(event) => updateAdvisor({ assignedAt: event.target.value || null })} /></Field>
        <div className="flex items-end"><Button type="button" variant="ghost" onClick={() => setData((current) => ({ ...current, advisor: null }))}><Trash2 size={16} aria-hidden="true" />Quitar asesor</Button></div>
      </div> : <Button type="button" variant="secondary" onClick={() => updateAdvisor({})}><Plus size={16} aria-hidden="true" />Agregar asesor</Button>}
    </Card>

    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Jurado</h2><Button type="button" variant="secondary" onClick={addJuryMember}><Plus size={16} aria-hidden="true" />Agregar integrante</Button></div>
      {(data.jury ?? []).map((member, index) => <div key={member.id ?? `new-${index}`} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <TeacherSelect label="Docente" value={member.teacherId || ''} teachers={teachers} onChange={(teacherId) => updateJury(index, { teacherId: teacherId || 0 })} />
        <Field label="Cargo"><select className={inputClass} value={member.role} onChange={(event) => updateJury(index, { role: event.target.value as JuryRole })}>{juryRoles.map((role) => <option key={role} value={role}>{role}</option>)}</select></Field>
        <ResolutionSelect value={member.resolutionClientId} resolutions={data.resolutions} onChange={(resolutionClientId) => updateJury(index, { resolutionClientId })} />
        <Button type="button" variant="ghost" aria-label="Quitar integrante del jurado" onClick={() => setData((current) => ({ ...current, jury: (current.jury ?? []).filter((_, itemIndex) => itemIndex !== index) }))}><Trash2 size={16} aria-hidden="true" /></Button>
      </div>)}
      {!data.jury?.length && <p className="text-sm text-muted">Sin jurado. El contrato permite eliminarlo al guardar.</p>}
    </Card>

    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Sorteos externos</h2><p className="mt-1 text-xs text-muted">Registra el resultado; esta pantalla no realiza sorteos.</p></div><Button type="button" variant="secondary" onClick={() => setData((current) => ({ ...current, draws: [...current.draws, { date: '', resolutionClientId: null, teacherIds: [] }] }))}><Plus size={16} aria-hidden="true" />Agregar sorteo</Button></div>
      {data.draws.map((draw, index) => <div key={draw.id ?? `new-${index}`} className="space-y-4 rounded-lg border border-outline p-4">
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Fecha del sorteo"><input className={inputClass} required type="date" min={detail.summary.startDate} max={new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })} value={draw.date} onChange={(event) => updateDraw(index, { date: event.target.value })} /></Field><ResolutionSelect value={draw.resolutionClientId} resolutions={data.resolutions} onChange={(resolutionClientId) => updateDraw(index, { resolutionClientId })} /></div>
        <fieldset><legend className="mb-2 text-xs font-medium text-muted">Docentes seleccionados</legend><div className="grid gap-2 sm:grid-cols-2">{teachers.map((teacher) => <label key={teacher.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draw.teacherIds.includes(teacher.id)} onChange={(event) => updateDraw(index, { teacherIds: event.target.checked ? [...draw.teacherIds, teacher.id] : draw.teacherIds.filter((id) => id !== teacher.id) })} />{teacher.fullName}</label>)}</div></fieldset>
        <Button type="button" variant="ghost" onClick={() => setData((current) => ({ ...current, draws: current.draws.filter((_, itemIndex) => itemIndex !== index) }))}><Trash2 size={16} aria-hidden="true" />Quitar sorteo</Button>
      </div>)}
      {!data.draws.length && <p className="text-sm text-muted">No hay sorteos registrados.</p>}
    </Card>

    <Card className="space-y-4 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Sustentación</h2>
      {data.defense ? <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fecha"><input className={inputClass} required type="date" min={detail.summary.startDate} value={data.defense.date} onChange={(event) => setData((current) => ({ ...current, defense: current.defense ? { ...current.defense, date: event.target.value } : null }))} /></Field>
        <Field label="Resultado"><select className={inputClass} value={data.defense.result ?? ''} onChange={(event) => setData((current) => ({ ...current, defense: current.defense ? { ...current.defense, result: event.target.value || null } : null }))}><option value="">Sin resultado</option>{['Pendiente', 'Aprobado', 'Desaprobado'].map((result) => <option key={result}>{result}</option>)}</select></Field>
        <Button type="button" variant="ghost" onClick={() => setData((current) => ({ ...current, defense: null }))}><Trash2 size={16} aria-hidden="true" />Quitar sustentación</Button>
      </div> : <Button type="button" variant="secondary" onClick={() => setData((current) => ({ ...current, defense: { date: '', result: 'Pendiente' } }))}><Plus size={16} aria-hidden="true" />Agregar sustentación</Button>}
    </Card>

    <div className="flex justify-end"><Button type="submit" disabled={submitting || loadingTeachers || Boolean(catalogError)} aria-busy={submitting}><Save size={16} aria-hidden="true" />{submitting ? 'Guardando…' : 'Guardar datos académicos'}</Button></div>
  </form>
}

export function BackendStatusEditor({ expedientId, statusId, statuses, onSaved }: {
  expedientId: number
  statusId: number | null
  statuses: Status[]
  onSaved: (status: Status) => void
}) {
  const [selectedId, setSelectedId] = useState(statusId ? String(statusId) : '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    const status = statuses.find((item) => item.id === Number(selectedId))
    if (!status) {
      setError('Selecciona un estado válido.')
      return
    }
    setSaving(true)
    try {
      await expedientsApi.updateStatus(expedientId, status.id)
      onSaved(status)
      setSuccess(`Estado actualizado a «${status.name}».`)
    } catch (cause) {
      setError(messageFrom(cause))
    } finally {
      setSaving(false)
    }
  }

  return <Card className="space-y-4 p-5 sm:p-6">
    <h2 className="text-lg font-semibold">Estado del expediente</h2>
    {error && <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">{error}</p>}
    {success && <p role="status" className="rounded-lg bg-success-soft p-3 text-sm text-success">{success}</p>}
    <form onSubmit={save} className="flex flex-wrap items-end gap-3">
      <Field label="Estado administrativo"><select className={inputClass} required value={selectedId} onChange={(event) => setSelectedId(event.target.value)}><option value="">Selecciona un estado</option>{statuses.map((status) => <option key={status.id} value={status.id}>{status.name}</option>)}</select></Field>
      <Button type="submit" disabled={saving || !statuses.length} aria-busy={saving}><Save size={16} aria-hidden="true" />{saving ? 'Guardando…' : 'Guardar estado'}</Button>
    </form>
  </Card>
}
