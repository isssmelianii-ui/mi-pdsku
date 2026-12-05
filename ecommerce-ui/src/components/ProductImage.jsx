import { useState } from 'react'
import { formatProductImage } from '../api/aggregate'

const productImageFallbacks = [
  {
    matches: /keyboard|keypad/i,
    src: 'https://images.unsplash.com/photo-1595225476474-87563907a212?w=800&auto=format&fit=crop&q=80',
  },
  {
    matches: /mouse/i,
    src: 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=800&auto=format&fit=crop&q=80',
  },
  {
    matches: /headset|headphone/i,
    src: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80',
  },
]

function getProductImageFallback(name) {
  return productImageFallbacks.find(({ matches }) => matches.test(name))?.src ?? null
}

export default function ProductImage({ image, name, className }) {
  const source = formatProductImage(image)
  const fallback = getProductImageFallback(name)
  const [imageSource, setImageSource] = useState(() =>
    source ? 'product' : fallback ? 'fallback' : 'placeholder',
  )

  if (imageSource === 'placeholder') {
    return (
      <div className="product-image-placeholder" role="img" aria-label={`Gambar ${name} belum tersedia`}>
        <span aria-hidden="true">🛍️</span>
        <strong>{name}</strong>
        <small>Foto produk belum tersedia</small>
      </div>
    )
  }

  return (
    <img
      className={className}
      src={imageSource === 'fallback' ? fallback : source}
      alt={name}
      onLoad={(event) => {
        if (
          imageSource === 'product' &&
          (event.currentTarget.naturalWidth <= 1 || event.currentTarget.naturalHeight <= 1)
        ) {
          setImageSource(fallback ? 'fallback' : 'placeholder')
        }
      }}
      onError={() => {
        setImageSource(imageSource === 'fallback' ? 'placeholder' : fallback ? 'fallback' : 'placeholder')
      }}
    />
  )
}
