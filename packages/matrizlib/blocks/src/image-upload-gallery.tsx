'use client'

import { useState } from 'react'
import { BlobUploader, type BlobUploaderProps, type UploadItem } from '@matriz/primitives'
import { cn } from '@matriz/react-utils'
import { type GalleryImage, ImageGallery } from './image-gallery'

export interface ImageUploadGalleryProps extends Omit<BlobUploaderProps, 'accept' | 'onItemsChange'> {
  /** Images that already exist (e.g. saved product photos). */
  initial?: GalleryImage[]
  galleryLabel: string
}

const toGallery = (items: UploadItem[]): GalleryImage[] =>
  items.filter((i) => i.status === 'done' && i.previewUrl).map((i) => ({ id: i.id, src: i.previewUrl as string, alt: i.name }))

/** Uploader + gallery: finished image uploads join the gallery and open in the lightbox. */
export function ImageUploadGallery({ initial = [], galleryLabel, className, ...uploader }: ImageUploadGalleryProps) {
  const [uploaded, setUploaded] = useState<GalleryImage[]>([])
  const images = [...uploaded, ...initial]

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <BlobUploader {...uploader} accept="image/*" onItemsChange={(items) => setUploaded(toGallery(items))} />
      <ImageGallery images={images} label={galleryLabel} />
    </div>
  )
}
