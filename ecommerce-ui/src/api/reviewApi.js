// src/api/reviewApi.js
import { request } from './http'

const BASE_URL = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8080'

export const getProductReviews = (productId) =>
  request(BASE_URL, `/reviews/product/${productId}`).then((res) => res.data ?? res)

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