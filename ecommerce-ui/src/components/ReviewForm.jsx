// src/components/ReviewForm.jsx
// Formulir untuk menulis review. Mengirim ke review-service lewat reviewApi.
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { createReview } from '../api/reviewApi'
import { useAuth } from '../auth/AuthContext'
import { describeError } from '../utils/format'

export default function ReviewForm({ productId, onCreated }) {
  const { user } = useAuth()
  const location = useLocation()
  const [rating, setRating] = useState(0)
  const [hoveredRating, setHoveredRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault() // cegah browser memuat ulang halaman
    if (!rating) {
      setError(new Error('Pilih rating bintang terlebih dahulu'))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await createReview({ productId, userId: user.id, rating, comment })
      setComment('')
      setRating(0)
      onCreated() // beri tahu halaman induk supaya daftar review dimuat ulang
    } catch (err) {
      setError(err)
    } finally {
      setSubmitting(false)
    }
  }

  // Review hanya bisa ditulis oleh user yang sudah login.
  if (!user) {
    return (
      <p className="muted">
        <Link to="/login" state={{ from: location.pathname }}>
          Masuk
        </Link>{' '}
        untuk menulis review.
      </p>
    )
  }

  return (
    <form className="form review-form" onSubmit={handleSubmit}>
      <h3>Tulis ulasan</h3>
      <p className="muted">Bagikan pengalamanmu sebagai {user.name}.</p>
      <fieldset className="rating-picker">
        <legend>Rating</legend>
        <div className="rating-stars" onMouseLeave={() => setHoveredRating(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              className={`rating-star-button ${
                value <= (hoveredRating || rating) ? 'is-selected' : ''
              }`}
              aria-label={`${value} dari 5 bintang`}
              aria-pressed={rating === value}
              disabled={submitting}
              onMouseEnter={() => setHoveredRating(value)}
              onClick={() => setRating(value)}
            >
              ★
            </button>
          ))}
          <span className="rating-hint">
            {rating ? `${rating} dari 5` : 'Klik bintang untuk memberi rating'}
          </span>
        </div>
      </fieldset>
      <label className="review-comment-label">
        Tulis ulasan
        <textarea
          className="review-comment"
          rows="3"
          maxLength="1000"
          placeholder="Ceritakan pengalamanmu menggunakan produk ini..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          required
        />
      </label>
      {error && <p className="alert alert-error">{describeError(error)}</p>}
      <button type="submit" disabled={submitting || !rating}>
        {submitting ? 'Mengirim...' : 'Kirim review'}
      </button>
    </form>
  )
}
