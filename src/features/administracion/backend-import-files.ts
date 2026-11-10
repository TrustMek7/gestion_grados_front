import type { ImportPreview } from './api/admin-types'

export const serverImportColumns = ['numero_expediente', 'fecha_inicio', 'nombres', 'apellidos', 'titulo_trabajo', 'documento', 'escuela', 'programa_academico', 'modalidad', 'estado']
export const maxImportBytes = 20 * 1024 * 1024

export function validateImportFile(file: File): string {
  if (!/\.xlsx$/i.test(file.name)) return 'Selecciona un archivo con extensión .xlsx.'
  if (!file.size) return 'El archivo está vacío.'
  if (file.size > maxImportBytes) return 'Selecciona un archivo de hasta 20 MB.'
  if (file.name.length > 255) return 'El nombre del archivo no debe superar 255 caracteres.'
  return ''
}
async function download(workbook: import('exceljs').Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([new Uint8Array(buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.append(a); a.click(); a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export async function downloadServerTemplate() {
  const { default: ExcelJS } = await import('exceljs')
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Expedientes')
  sheet.addRow(serverImportColumns)
  sheet.getRow(1).font = { bold: true }
  sheet.columns.forEach((column) => { column.width = 26; column.numFmt = '@' })
  sheet.views = [{ state: 'frozen', ySplit: 1 }]
  const help = book.addWorksheet('Instrucciones')
  help.addRows([
    ['Campo / criterio', 'Instrucción'],
    ['Obligatorios', serverImportColumns.slice(0, 5).join(', ')],
    ['Fecha', 'AAAA-MM-DD. No puede ser posterior a hoy en America/Lima.'],
    ['Documento', 'Opcional. Conservar como texto para mantener ceros iniciales.'],
    ['Escuela, modalidad y estado', 'Opcionales. Usar el nombre exacto de los catálogos del sistema.'],
    ['Datos', 'Completar la primera hoja; una fila por expediente. No cambiar los encabezados.'],
    ['Confirmación', 'La previsualización no importa expedientes. Confirmar importa solo VALID; OBSERVED y REJECTED se omiten.'],
  ])
  help.columns = [{ width: 32 }, { width: 100 }]
  help.getColumn(2).alignment = { wrapText: true }
  await download(book, 'UNSA-plantilla-carga-historica.xlsx')
}
export async function downloadServerReview(preview: ImportPreview) {
  const { default: ExcelJS } = await import('exceljs')
  const book = new ExcelJS.Workbook()
  book.addWorksheet('Resumen').addRows([
    ['Archivo', preview.fileName], ['Lote', preview.importId], ['Válidas', preview.validRecords],
    ['Observadas no importables', preview.observedRecords], ['Rechazadas', preview.rejectedRecords],
    ['Criterio', 'Solo se importan las filas VALID al confirmar.'],
  ])
  const sheet = book.addWorksheet('Revision')
  sheet.addRows([['Fila', 'Estado del servidor', 'Detalle'], ...preview.rows.map((row) => [row.rowNumber, row.status, row.messages.join(' ')])])
  sheet.columns = [{ width: 12 }, { width: 24 }, { width: 100 }]
  sheet.getColumn(3).alignment = { wrapText: true }
  await download(book, `UNSA-revision-lote-${preview.importId}.xlsx`)
}
