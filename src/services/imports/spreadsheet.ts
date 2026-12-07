import * as XLSX from 'xlsx'

export function readSpreadsheet(file: File): Promise<{ sheets: string[]; rows: Record<string, unknown>[] }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Unable to read spreadsheet'))
    reader.onload = () => {
      try {
        const workbook = XLSX.read(reader.result, { type: 'array', cellDates: true })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        resolve({
          sheets: workbook.SheetNames,
          rows: XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' }),
        })
      } catch (error) {
        reject(error)
      }
    }
    reader.readAsArrayBuffer(file)
  })
}
