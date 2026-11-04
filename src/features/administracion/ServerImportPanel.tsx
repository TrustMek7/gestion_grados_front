import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Download, Upload } from 'lucide-react'
import { Badge } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { Card } from '../../shared/ui/Card'
import { InputField } from '../../shared/ui/InputField'
import { useDossiers } from '../expedientes/dossier-context'
import { ApiError } from '../../shared/api/http-client'
import { confirmImport, getImport, getImports, previewImport } from './api/admin-service'
import type { ImportBatchResponse, ImportPreview } from './api/admin-types'
import { downloadServerReview, downloadServerTemplate, validateImportFile } from './backend-import-files'
import { adminError, useAdminList } from './use-admin-list'

const rowLabels = { VALID: 'Válida', OBSERVED: 'Observada · no se importa', REJECTED: 'Rechazada' } as const

export function ServerImportPanel() {
  const { retrySync } = useDossiers()
  const batches = useAdminList(getImports)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [confirmed, setConfirmed] = useState<ImportBatchResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [phase, setPhase] = useState<'ready' | 'uncertain' | 'blocked' | 'completed'>('ready')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [page, setPage] = useState(1)
  const pending = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)

  async function action(work: () => Promise<void>) {
    if (pending.current) return
    pending.current = true; setBusy(true); setError(''); setMessage('')
    try { await work() } catch (cause: unknown) { setError(adminError(cause)) }
    finally { pending.current = false; setBusy(false) }
  }
  function reset() {
    setFile(null); setPreview(null); setConfirmed(null); setPhase('ready'); setPage(1)
    if (fileInput.current) fileInput.current.value = ''
  }
  function applyCompleted(batch: ImportBatchResponse, recovered = false) {
    setConfirmed(batch); setPhase('completed')
    setMessage(`${recovered ? 'Se comprobó que el lote ya está confirmado' : 'Carga confirmada'}: ${batch.importedRecords} importados, ${batch.observedRecords} observados no importados y ${batch.rejectedRecords} rechazados.`)
    batches.reload()
    retrySync()
  }
  async function checkResult() {
    if (!preview) return
    const batch = await getImport(preview.importId)
    if (batch.status === 'COMPLETED') applyCompleted(batch, true)
    else {
      batches.reload()
      setMessage('El lote continúa pendiente. No se ha confirmado el resultado de la operación; consulta de nuevo antes de volver a importar el archivo.')
    }
  }
  async function confirm() {
    if (!preview || !preview.validRecords || phase !== 'ready') return
    await action(async () => {
      try {
        const batch = await confirmImport(preview.importId)
        applyCompleted(batch)
      } catch (cause: unknown) {
        // No repetir POST ante una respuesta perdida: puede haber terminado en servidor.
        setPhase(cause instanceof ApiError && cause.status >= 400 && cause.status < 500 ? 'blocked' : 'uncertain')
        try {
          const batch = await getImport(preview.importId)
          if (batch.status === 'COMPLETED') { applyCompleted(batch, true); return }
        } catch { /* Conservar la revisión y permitir consultar el lote de nuevo. */ }
        throw cause
      }
    })
  }
  const visibleRows = preview?.rows.slice((page - 1) * 10, page * 10) ?? []
  const pages = Math.ceil((preview?.rows.length ?? 0) / 10)

  return <div className="space-y-6">
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-lg font-semibold">Carga histórica inicial</h2><p className="mt-2 max-w-2xl text-sm text-muted">Carga el Excel para revisar sus filas. Los expedientes se registran únicamente después de confirmar.</p></div>
        <Button variant="secondary" disabled={busy} onClick={() => void action(downloadServerTemplate)}><Download size={16} aria-hidden="true" />Descargar plantilla</Button>
      </div>
      <div className="mt-5 rounded-xl border border-dashed border-outline bg-canvas p-5">
        <Upload className="mb-3 text-brand" aria-hidden="true" />
        <InputField ref={fileInput} label="Archivo histórico Excel" type="file" accept=".xlsx" disabled={busy} onChange={(event) => {
          const selected = event.target.files?.[0] ?? null
          setFile(selected); setPreview(null); setConfirmed(null); setPhase('ready'); setPage(1); setMessage('')
          setError(selected ? validateImportFile(selected) : '')
        }} />
        <p className="mt-3 text-xs text-muted">XLSX · Hasta 20 MB. Encabezados obligatorios: numero_expediente, fecha_inicio, nombres, apellidos y titulo_trabajo.</p>
        <Button className="mt-4" disabled={busy || !file || Boolean(validateImportFile(file))} onClick={() => void action(async () => {
          if (!file) return
          const issue = validateImportFile(file)
          if (issue) throw new Error(issue)
          setPreview(null); setConfirmed(null)
          const next = await previewImport(file)
          setPreview(next); setPhase('ready'); setPage(1); batches.reload()
        })}>{busy ? 'Procesando…' : 'Previsualizar archivo'}</Button>
      </div>
    </Card>
    {error && <p role="alert" className="rounded-lg bg-danger-soft p-4 text-sm text-danger">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-info-soft p-4 text-sm text-info">{message} {confirmed && <Link to="/expedientes" className="font-semibold underline">Consultar expedientes</Link>}</p>}
    {preview && <Card className="min-w-0 overflow-hidden">
      <div className="space-y-3 p-5">
        <h2 id="server-import-preview" className="text-lg font-semibold">Previsualización de la carga</h2>
        <p className="break-all text-sm text-muted">{preview.fileName} · Lote #{preview.importId}</p>
        <div className="flex flex-wrap gap-3"><Badge tone="success">{preview.validRecords} válidas</Badge><Badge tone="warning">{preview.observedRecords} observadas</Badge><Badge tone="danger">{preview.rejectedRecords} rechazadas</Badge></div>
        <p className="text-sm text-muted">Solo se importarán las filas válidas. Las observadas y rechazadas se omiten; corrígelas y vuelve a previsualizar para incluirlas.</p>
        {!preview.validRecords && <p className="text-sm text-warning">No hay filas válidas para confirmar.</p>}
      </div>
      <div role="region" aria-labelledby="server-import-preview" tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-144 text-left text-sm"><caption className="sr-only">Resultado de cada fila validada por el servidor.</caption><thead className="border-y border-outline bg-brand-soft/30"><tr>{['Fila', 'Resultado', 'Detalle'].map((label) => <th key={label} scope="col" className="px-5 py-3">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-outline">{visibleRows.map((row) => <tr key={row.rowNumber}><th scope="row" className="px-5 py-4">{row.rowNumber}</th><td className="px-5 py-4"><Badge tone={row.status === 'VALID' ? 'success' : row.status === 'OBSERVED' ? 'warning' : 'danger'}>{rowLabels[row.status]}</Badge></td><td className="max-w-xl px-5 py-4 text-xs">{row.messages.join(' ') || 'Sin observaciones'}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline p-5">
        <p className="text-xs text-muted">Página {page} de {pages}</p><div className="flex gap-2"><Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</Button><Button variant="secondary" disabled={page === pages} onClick={() => setPage(page + 1)}>Siguiente</Button></div>
      </div>
      <div className="flex flex-wrap justify-end gap-3 border-t border-outline p-5">
        <Button variant="ghost" disabled={busy} onClick={() => void action(() => downloadServerReview(preview))}>Descargar observaciones</Button>
        <Button variant="secondary" disabled={busy} onClick={() => { reset(); setError(''); setMessage('La revisión se cerró. El historial mantiene el estado guardado en el servidor.') }}>Cerrar revisión</Button>
        {phase === 'ready' && <Button disabled={busy || !preview.validRecords} onClick={() => void confirm()}>{busy ? 'Procesando…' : `Confirmar importación (${preview.validRecords})`}</Button>}
        {(phase === 'uncertain' || phase === 'blocked') && <Button disabled={busy} onClick={() => void action(checkResult)}>Consultar resultado del lote</Button>}
      </div>
      {(phase === 'uncertain' || phase === 'blocked') && <p role="alert" className="px-5 pb-5 text-sm text-warning">No se repetirá la confirmación automáticamente. Consulta el resultado; si el servidor rechazó el lote, corrige el archivo y genera otra previsualización.</p>}
    </Card>}
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Historial de lotes</h2><Button variant="secondary" disabled={batches.loading || busy} onClick={batches.reload}>Actualizar lotes</Button></div>
      <p className="mt-2 text-xs text-muted">Incluye revisiones pendientes y cargas confirmadas. La fecha corresponde al registro del lote.</p>
      {batches.loading && <p role="status" className="mt-4 text-sm">Consultando lotes…</p>}
      {batches.error && <div role="alert" className="mt-4 text-sm text-danger">{batches.error} <Button variant="ghost" onClick={batches.reload}>Reintentar lotes</Button></div>}
      {!batches.loading && !batches.error && !batches.items.length && <p className="mt-4 text-sm text-muted">No hay lotes registrados en el servidor.</p>}
      <ul className="mt-4 divide-y divide-outline">{batches.items.map((batch) => <li key={batch.id} className="space-y-2 py-4">
        <div className="flex flex-wrap gap-2"><h3 className="break-all text-sm font-semibold">Lote #{batch.id} · {batch.fileName}</h3><Badge tone={batch.status === 'COMPLETED' ? 'success' : 'warning'}>{batch.status === 'COMPLETED' ? 'Confirmado' : 'Pendiente de confirmación'}</Badge></div>
        <p className="text-xs text-muted">{new Date(batch.importedAt).toLocaleString('es-PE')} · Usuario #{batch.importedById}</p>
        <p className="text-sm">{batch.importedRecords} importados · {batch.observedRecords} observados no importados · {batch.rejectedRecords} rechazados · {batch.totalRecords} filas</p>
      </li>)}</ul>
    </Card>
  </div>
}
