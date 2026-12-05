// src/api/aggregate.js
import { getCart } from './cartApi'
import { getProduct, getProducts } from './productApi'
import { getProductReviews } from './reviewApi'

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

// Mengambil produk dan ringkasan ulasan melalui API Gateway.
export async function getCatalog() {
  const items = await getProducts()
  const reviewResults = await Promise.allSettled(
    items.map((item) => getProductReviews(item.id)),
  )

  const products = items.map((item, index) => {
    const result = reviewResults[index]
    const reviews = result.status === 'fulfilled' ? result.value : null

    return {
      ...item,
      category: item.category || 'Umum',
      price: Number(item.price || 0),
      stock: Number(item.stock ?? 0),
      rating: reviews?.summary.average_rating ?? 0,
      averageRating: reviews?.summary.average_rating ?? 0,
      reviewsCount: reviews?.summary.total_reviews ?? 0,
      reviews: reviews?.reviews ?? [],
      image: formatProductImage(item.image),
    }
  })

  return {
    products,
    reviewServiceAvailable: reviewResults.every((result) => result.status === 'fulfilled'),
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