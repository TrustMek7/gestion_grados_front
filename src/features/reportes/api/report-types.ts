/** Contrato exacto de GET /reports/* (ReportResponse del backend). */
export type ReportCell = string | number | null
export interface ReportResponse {
  title: string
  columns: string[]
  rows: ReportCell[][]
}
