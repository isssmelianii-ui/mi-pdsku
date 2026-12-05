// src/api/reviewApi.js
import { request } from './http'

const BASE_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8080'

export async function getProductReviews(productId) {
  const payload = await request(BASE_URL, `/reviews/product/${productId}`).then(
    (res) => res.data ?? res,
  )
  const reviews = Array.isArray(payload) ? payload : payload?.reviews
  if (!Array.isArray(reviews)) {
    throw new Error('Format respons ulasan tidak valid')
  }

  const normalizedReviews = reviews.map((review) => ({
    ...review,
    id: review.id ?? review._id,
  }))
  const ratings = normalizedReviews.map((review) => Number(review.rating)).filter(Number.isFinite)
  const summary = payload.summary ?? {}

  return {
    summary: {
      average_rating:
        summary.average_rating ??
        (ratings.length ? ratings.reduce((total, rating) => total + rating, 0) / ratings.length : 0),
      total_reviews: summary.total_reviews ?? normalizedReviews.length,
    },
    reviews: normalizedReviews,
  }
}

export const createReview = ({ productId, userId, rating, comment }) =>
  request(BASE_URL, '/reviews', {
    method: 'POST',
    body: {
      product_id: String(productId),
      user_id: String(userId),
      rating: Number(rating),
      comment,
    },
  }).then((res) => res.data ?? res)