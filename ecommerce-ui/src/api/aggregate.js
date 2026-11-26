// src/api/aggregate.js
import { request } from './http'
import { getCart } from './cartApi'
import { getProduct } from './productApi'
import { getProductReviews } from './reviewApi'

const GATEWAY_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8080'

function formatProductImage(image) {
  if (!image || typeof image !== 'string') {
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60'
  }
  const cleaned = image.trim()
  if (!cleaned) {
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60'
  }
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('data:')) {
    return cleaned
  }
  const compactBase64 = cleaned.replace(/\s+/g, '')
  return `data:image/png;base64,${compactBase64}`
}

// Mengambil katalog produk teragregasi (produk + ulasan + rating) dari API Gateway.
export async function getCatalog() {
  const payload = await request(GATEWAY_URL, '/catalog')
  const items = Array.isArray(payload?.data) ? payload.data : []

  const products = items.map((item) => ({
    ...item,
    id: item.id,
    name: item.name,
    category: item.category || 'Umum',
    price: Number(item.price || 0),
    stock: Number(item.stock ?? 0),
    rating: item.average_rating ?? 0,
    averageRating: item.average_rating,
    reviewsCount: Number(item.review_count ?? item.reviews?.length ?? 0),
    reviews: Array.isArray(item.reviews) ? item.reviews : [],
    image: formatProductImage(item.image),
  }))

  return {
    products,
    reviewServiceAvailable: Boolean(payload?.review_service_available),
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