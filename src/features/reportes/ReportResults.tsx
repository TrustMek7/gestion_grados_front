import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChartNoAxesCombined } from 'lucide-react'
import { Card } from '../../shared/ui/Card'
import { Button } from '../../shared/ui/Button'
import { EmptyState } from '../../shared/ui/EmptyState'
import { reportTypes } from './report-model'
import type { ReportData, ReportType } from './report-model'

export function ReportTabs({ type }: { type: ReportType }) {
  return <nav aria-label="Tipos de reporte" className="flex flex-wrap gap-2 rounded-xl bg-brand-soft/40 p-2">{(Object.entries(reportTypes) as [ReportType, string][]).map(([key, label]) => <Link key={key} to={`?tipo=${key}`} aria-current={type === key ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-medium ${type === key ? 'bg-brand text-white' : 'text-muted hover:bg-white hover:text-brand'}`}>{label}</Link>)}</nav>
}

export function ReportResults({ report, page, onPage, distribution }: { report: ReportData; page: number; onPage: (page: number) => void; distribution?: ReactNode }) {
  const pages = Math.max(1, Math.ceil(report.table.rows.length / 8))
  const currentPage = Math.min(page, pages)
  return <>
    <dl aria-label="Indicadores del reporte" className="grid gap-5 sm:grid-cols-3">{report.stats.map(([label, value]) => <Card key={label} className="border-t-4 border-t-brand p-5"><dt className="text-sm text-muted">{label}</dt><dd className="mt-3 text-3xl font-semibold">{value}</dd></Card>)}</dl>
    {distribution}
    <Card className="min-w-0 overflow-hidden"><div className="p-5"><h2 id="report-title" className="text-lg font-semibold">{report.table.title}</h2><p className="mt-2 text-xs text-muted">{report.table.rows.length} filas · La descarga incluye todas las páginas.</p></div>
      {report.table.rows.length ? <div role="region" aria-labelledby="report-title" tabIndex={0} className="overflow-x-auto"><table className="w-full min-w-200 text-left text-sm"><caption className="sr-only">{report.table.title}</caption><thead className="border-y border-outline bg-brand-soft/30 text-xs text-muted"><tr>{report.table.columns.map((column) => <th key={column} scope="col" className="px-5 py-3 font-medium">{column}</th>)}</tr></thead><tbody className="divide-y divide-outline">{report.table.rows.slice((currentPage - 1) * 8, currentPage * 8).map((row, index) => <tr key={index} className="align-top hover:bg-canvas">{row.map((cell, column) => <td key={column} className="max-w-80 px-5 py-4 break-words">{report.table.columns[column] === 'Expediente' && cell !== '' ? <Link className="font-medium text-brand hover:underline" to={`/expedientes/${encodeURIComponent(String(cell))}`}>{cell}</Link> : cell}</td>)}</tr>)}</tbody></table></div> : <EmptyState icon={ChartNoAxesCombined} title="Sin datos para este reporte" description="Prueba otros filtros o registra la información correspondiente en los expedientes." />}
      <nav aria-label="Páginas del reporte" className="flex flex-wrap items-center justify-between gap-3 border-t border-outline p-5"><p className="text-xs text-muted">Página {currentPage} de {pages}</p><div className="flex gap-2"><Button variant="secondary" disabled={currentPage === 1} onClick={() => onPage(currentPage - 1)}>Anterior</Button><Button variant="secondary" disabled={currentPage === pages} onClick={() => onPage(currentPage + 1)}>Siguiente</Button></div></nav>
    </Card>
  </>
}
