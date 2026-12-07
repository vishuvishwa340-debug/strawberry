import { createWorker } from 'tesseract.js'

export async function extractText(file: File, onProgress?: (progress: number) => void) {
  const worker = await createWorker('eng')
  try {
    const result = await worker.recognize(file)
    if (onProgress) onProgress(1)
    return result.data.text
  } finally {
    await worker.terminate()
  }
}
