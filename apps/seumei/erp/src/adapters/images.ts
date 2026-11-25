import { MAX_INLINE_IMAGE_CHARS } from '@/domain/onboarding/contracts'

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']
export const ACCEPTED_IMAGE_TYPES = ACCEPTED.join(',')

/**
 * Sandbox asset adapter: downsizes in the browser and returns an inline image that fits
 * the asset contract. A hosted storage adapter can replace this without changing callers.
 */
export async function fileToImageUrl(file: File, maxSize = 640): Promise<string> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Use uma imagem PNG, JPG ou WebP.')
  if (file.size > 15 * 1024 * 1024) throw new Error('Imagem acima de 15 MB. Escolha uma menor.')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Não conseguimos processar essa imagem.')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const keepAlpha = file.type === 'image/png'
  for (const quality of [0.86, 0.72, 0.58, 0.44]) {
    const url = canvas.toDataURL(keepAlpha ? 'image/webp' : 'image/jpeg', quality)
    if (url.length <= MAX_INLINE_IMAGE_CHARS) return url
  }
  throw new Error('Imagem muito detalhada. Tente uma versão menor.')
}
