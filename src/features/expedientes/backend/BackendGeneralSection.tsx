import { Card } from '../../../shared/ui/Card'
import { formatDate } from '../../dashboard/dashboard-model'
import { BackendDataItem } from './BackendDataItem'
import type { ExpedientSummary } from '../api/api-types'

function optionalDate(value: string | null): string {
  return value ? formatDate(value) : 'Sin registrar'
}

function optionalText(value: string | null): string {
  return value?.trim() || 'Sin registrar'
}

function optionalDateTime(value: string | null): string {
  if (!value) return 'Sin registrar'
  return new Date(value).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' })
}

export function BackendGeneralSection({ summary }: { summary: ExpedientSummary }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Datos generales</h2>
      <p className="mt-1 text-sm text-muted">Información registrada en el servidor.</p>
      <dl className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <BackendDataItem label="Graduando">{summary.graduateName}</BackendDataItem>
        <BackendDataItem label="Documento">{optionalText(summary.documentNumber)}</BackendDataItem>
        <BackendDataItem label="Escuela">{optionalText(summary.schoolName)}</BackendDataItem>
        <BackendDataItem label="Programa">{optionalText(summary.academicProgram)}</BackendDataItem>
        <BackendDataItem label="Modalidad">{optionalText(summary.modalityName)}</BackendDataItem>
        <BackendDataItem label="Estado">{optionalText(summary.statusName)}</BackendDataItem>
        <BackendDataItem label="Fecha de inicio">{optionalDate(summary.startDate)}</BackendDataItem>
        <BackendDataItem label="Fecha de sustentación">{optionalDate(summary.defenseDate)}</BackendDataItem>
        <BackendDataItem label="Resultado">{optionalText(summary.defenseResult)}</BackendDataItem>
        <BackendDataItem label="Título de investigación">{optionalText(summary.researchTitle)}</BackendDataItem>
        <BackendDataItem label="Registrado por">{optionalText(summary.createdByName)}</BackendDataItem>
        <BackendDataItem label="Última actualización">{optionalDateTime(summary.updatedAt)}</BackendDataItem>
      </dl>
    </Card>
  )
}
