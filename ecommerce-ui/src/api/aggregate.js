// src/api/aggregate.js
import { getCart } from './cartApi'
import { request } from './http'
import { getProduct } from './productApi'
import { getProductReviews } from './reviewApi'

const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8080'

export function formatProductImage(image) {
  if (!image || typeof image !== 'string') {
    return ''
  }
  const cleaned = image.trim()
  if (!cleaned) {
    return ''
  }
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('data:')) {
    return cleaned
  }
  const compactBase64 = cleaned.replace(/\s+/g, '')
  const imageType = compactBase64.startsWith('/9j/')
    ? 'image/jpeg'
    : compactBase64.startsWith('R0lGOD')
      ? 'image/gif'
      : compactBase64.startsWith('UklGR')
        ? 'image/webp'
        : 'image/png'
  return `data:${imageType};base64,${compactBase64}`
}

// Mengambil katalog produk + ringkasan rating dan status stale melalui endpoint gabungan /catalog di gateway.
export async function getCatalog() {
  const payload = await request(GATEWAY_URL, '/catalog')
  const rawItems = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : []
  const stale = Boolean(payload?.meta?.stale)
  const rawDegraded = payload?.meta?.degraded
  const degraded = Array.isArray(rawDegraded)
    ? rawDegraded
    : rawDegraded && typeof rawDegraded === 'object'
      ? Object.keys(rawDegraded).filter((k) => rawDegraded[k])
      : []

  const products = rawItems.map((item) => {
    const ratingObj = item.rating && typeof item.rating === 'object' ? item.rating : null
    const avgRating =
      ratingObj?.average_rating ??
      (typeof item.rating === 'number' ? item.rating : Number(item.averageRating ?? 0))
    const totalReviews = ratingObj?.total_reviews ?? Number(item.reviewsCount ?? 0)

    return {
      ...item,
      category: item.category || 'Umum',
      price: Number(item.price || 0),
      stock: Number(item.stock ?? 0),
      rating: avgRating,
      averageRating: avgRating,
      reviewsCount: totalReviews,
      reviews: Array.isArray(item.reviews) ? item.reviews : [],
      image: formatProductImage(item.image),
    }
  })

  return {
    products,
    stale,
    degraded,
    reviewServiceAvailable: !degraded.includes('review-service'),
  }
}

// Daftar produk beserta ringkasan rating.
export async function getProductsWithRating() {
  const { products } = await getCatalog()
  return products
}

// Detail satu produk beserta review-nya.
export async function getProductDetail(productId) {
  const [productResult, reviewResult] = await Promise.allSettled([
    getProduct(productId),
    getProductReviews(productId),
  ])

  if (productResult.status === 'rejected') throw productResult.reason

  return {
    product: productResult.value,
    reviews: reviewResult.status === 'fulfilled' ? reviewResult.value : null,
  }
}

// Isi keranjang beserta nama dan harga tiap produk.
export async function getCartDetail(userId) {
  const cart = await getCart(userId)
  const items = await Promise.all(
    cart.items.map(async (item) => {
      try {
        const product = await getProduct(item.product_id)
        return { ...item, product }
      } catch {
        return { ...item, product: null }
      }
    })
  )

  const totalPrice = items.reduce(
    (sum, item) => sum + (item.product ? Number(item.product.price) * item.quantity : 0),
    0
  )

  return { items, totalPrice }
}
