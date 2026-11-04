import { Link, useSearchParams } from 'react-router'
import { PageHeader } from '../../shared/ui/PageHeader'
import { ImportPanel } from './ImportPanel'
import { AccessPanel } from './AccessPanel'
import { useAuth } from '../auth/auth-context'
import { canManageExpedients } from '../auth/roles'
import { ServerImportPanel } from './ServerImportPanel'
import { ServerAccessPanel } from './ServerAccessPanel'
import { Card } from '../../shared/ui/Card'

export function AdministrationPage() {
  const [params] = useSearchParams()
  const { state: auth } = useAuth()
  const real = auth.status === 'authenticated' && auth.mode === 'real'
  const access = params.get('seccion') === 'accesos'
  if (real && !canManageExpedients(auth.user?.role)) return <Card><p role="alert" className="p-5">Se requiere autorización administrativa para acceder a esta sección.</p></Card>
  return <div className="space-y-6">
    <PageHeader title="Administración" description={real ? 'Carga histórica y accesos administrativos. Datos del servidor.' : 'Carga inicial de información histórica y accesos administrativos de demostración UNSA.'} />
    <nav aria-label="Secciones de administración" className="flex flex-wrap gap-2 border-b border-outline pb-3">{[['carga', 'Carga histórica'], ['accesos', real ? 'Accesos administrativos' : 'Accesos mock']].map(([key, label]) => <Link key={key} to={`?seccion=${key}`} aria-current={(key === 'accesos') === access ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-medium ${(key === 'accesos') === access ? 'bg-brand text-white' : 'text-muted hover:bg-brand-soft hover:text-brand'}`}>{label}</Link>)}</nav>
    {real ? access ? <ServerAccessPanel /> : <ServerImportPanel /> : access ? <AccessPanel /> : <ImportPanel />}
  </div>
}
