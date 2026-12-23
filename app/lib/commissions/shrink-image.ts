/** Keep browser uploads below the server's request limit, preserving small originals. */
export const IMAGE_UPLOAD_BUDGET = Math.floor(3.5 * 1024 * 1024)

export async function shrinkImage(file: Blob, budget = IMAGE_UPLOAD_BUDGET): Promise<Blob> {
  if (file.size <= budget) return file
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    try {
      const context = canvas.getContext('2d')
      if (!context) return file
      for (const limit of [2400, 1800, 1200, 800]) {
        const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height))
        canvas.width = Math.max(1, Math.round(bitmap.width * scale))
        canvas.height = Math.max(1, Math.round(bitmap.height * scale))
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        const compressed = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
        if (compressed && compressed.size <= budget) return compressed
      }
    } finally { bitmap.close() }
  } catch { /* the caller handles originals that still exceed the budget */ }
  return file
}
