import { useEffect, useRef, useState } from 'react'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { InputField } from '../../shared/ui/InputField'
import { useAuth } from '../auth/auth-context'
import { normalizeSearch } from '../dashboard/dashboard-model'
import { createAccess, getAccesses, setAccessActive } from './api/admin-service'
import type { AdministrativeAccess } from './api/admin-types'
import { adminError, useAdminList } from './use-admin-list'

export function ServerAccessPanel() {
  const { state: auth } = useAuth()
  const list = useAdminList(getAccesses)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [changing, setChanging] = useState<AdministrativeAccess | null>(null)
  const pending = useRef(false)
  const confirmation = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const ownEmail = auth.status === 'authenticated' ? auth.user?.email.trim().toLowerCase() : undefined
  const results = list.items.filter((access) => normalizeSearch(`${access.fullName} ${access.email}`).includes(normalizeSearch(query)))

  useEffect(() => { if (changing) confirmation.current?.focus() }, [changing])
  function closeConfirmation() {
    setChanging(null)
    requestAnimationFrame(() => trigger.current?.isConnected && trigger.current.focus())
  }

  function applySaved(saved: AdministrativeAccess) {
    list.setItems((current) => [...current.filter((item) => item.id !== saved.id), saved].sort((a, b) => a.fullName.localeCompare(b.fullName, 'es')))
  }
  async function save() {
    if (pending.current) return
    setError(''); setSuccess('')
    const fullName = name.trim()
    const normalized = email.trim().toLowerCase()
    if (!fullName || fullName.length > 200) { setError('Ingresa un nombre de hasta 200 caracteres.'); return }
    if (!/^[^\s@]+@unsa\.edu\.pe$/i.test(normalized) || normalized.length > 150) { setError('Ingresa un correo institucional @unsa.edu.pe de hasta 150 caracteres.'); return }
    if (list.items.some((item) => item.email.toLowerCase() === normalized)) { setError('Este correo ya está registrado.'); return }
    pending.current = true; setBusy(true)
    try {
      const saved = await createAccess(fullName, normalized)
      applySaved(saved); setName(''); setEmail('')
      setSuccess('Acceso administrativo registrado en el servidor.')
    } catch (cause: unknown) {
      setError(adminError(cause))
      // Una respuesta perdida puede corresponder a un alta completada. Consultar antes de reenviar.
      list.reload()
    } finally { pending.current = false; setBusy(false) }
  }
  async function toggle() {
    if (!changing || pending.current) return
    pending.current = true; setBusy(true); setError(''); setSuccess('')
    try {
      const saved = await setAccessActive(changing.id, !changing.active)
      applySaved(saved); closeConfirmation()
      setSuccess(`Acceso de ${saved.fullName} ${saved.active ? 'activado' : 'desactivado'} en el servidor.`)
    } catch (cause: unknown) {
      setError(adminError(cause))
      list.reload()
    } finally { pending.current = false; setBusy(false) }
  }

  return <div className="space-y-6">
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Registrar acceso administrativo</h2>
      <p className="mt-2 text-sm text-muted">Autoriza a personal administrativo con cuenta institucional. El acceso utiliza Google; aquí no se crean contraseñas.</p>
      <form noValidate className="mt-5 space-y-5" onSubmit={(event) => { event.preventDefault(); void save() }}>
        <fieldset disabled={busy || list.loading || Boolean(list.error)} className="grid gap-5 sm:grid-cols-2">
          <InputField label="Nombre del administrativo" required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
          <InputField label="Correo institucional" type="email" required maxLength={150} placeholder="persona@unsa.edu.pe" value={email} onChange={(event) => setEmail(event.target.value)} />
        </fieldset>
        <div className="flex flex-wrap justify-end gap-3"><Button variant="secondary" disabled={busy} onClick={() => { setName(''); setEmail(''); setError('') }}>Limpiar formulario</Button><Button type="submit" disabled={busy || list.loading || Boolean(list.error)}>{busy ? 'Guardando…' : 'Registrar acceso'}</Button></div>
      </form>
    </Card>
    {error && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{error}</p>}
    {success && <p role="status" className="rounded-lg bg-success-soft p-4 text-sm text-success">{success}</p>}
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Accesos registrados</h2><Button variant="secondary" disabled={list.loading || busy} onClick={list.reload}>Actualizar accesos</Button></div>
      <div className="mt-4"><InputField label="Buscar acceso" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre o correo institucional…" /></div>
      {list.loading && <p role="status" className="mt-4 text-sm">Consultando accesos…</p>}
      {list.error && <div role="alert" className="mt-4 text-sm text-danger">{list.error} <Button variant="ghost" onClick={list.reload}>Reintentar accesos</Button></div>}
      {!list.loading && !list.error && !results.length && <p className="mt-4 text-sm text-muted">No se encontraron accesos.</p>}
      <ul className="mt-4 divide-y divide-outline">{results.map((access) => {
        const self = access.email.trim().toLowerCase() === ownEmail
        return <li key={access.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="min-w-0"><h3 className="break-words font-semibold">{access.fullName}</h3><p className="mt-1 break-all text-sm text-muted">{access.email}</p><div className="mt-2 flex flex-wrap items-center gap-2"><Badge tone={access.active ? 'success' : 'warning'}>{access.active ? 'Activo' : 'Inactivo'}</Badge>{self && <span className="text-xs text-muted">Tu cuenta</span>}</div></div>
          <Button variant="secondary" disabled={busy || list.loading || Boolean(list.error) || self} aria-label={`${access.active ? 'Desactivar' : 'Activar'} acceso de ${access.fullName}`} onClick={(event) => { trigger.current = event.currentTarget; setChanging(access); setError(''); setSuccess('') }}>{access.active ? 'Desactivar' : 'Activar'}</Button>
        </li>
      })}</ul>
      {changing && <div ref={confirmation} tabIndex={-1} role="group" aria-labelledby="change-access-title" className="mt-5 space-y-3 rounded-lg border border-outline bg-canvas p-4">
        <h3 id="change-access-title" className="font-semibold">{changing.active ? 'Desactivar' : 'Activar'} acceso de {changing.fullName}</h3>
        <p className="text-sm text-muted">{changing.active ? 'El administrativo perderá el acceso a las operaciones protegidas, incluso si tenía una sesión abierta.' : 'El administrativo podrá volver a acceder con su cuenta institucional.'}</p>
        <div className="flex flex-wrap justify-end gap-3"><Button variant="secondary" disabled={busy} onClick={closeConfirmation}>Cancelar cambio</Button><Button disabled={busy} onClick={() => void toggle()}>{busy ? 'Guardando…' : changing.active ? 'Confirmar desactivación' : 'Confirmar activación'}</Button></div>
      </div>}
    </Card>
  </div>
}
