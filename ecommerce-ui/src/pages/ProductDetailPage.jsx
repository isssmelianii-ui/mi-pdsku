import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getCatalog } from '../api/aggregate'
import { createReview, getProductReviews } from '../api/reviewApi'
import { addToCart } from '../api/cartApi'

export const CATALOG_PRODUCTS = [
  {
    id: 1,
    name: 'Laptop Gaming Pro RTX',
    category: 'Elektronik',
    price: 12000000,
    stock: 10,
    rating: 4.9,
    reviewsCount: 24,
    description: 'Laptop gaming performa tinggi dengan prosesor generasi terbaru dan layar 144Hz.',
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=500&auto=format&fit=crop&q=60',
  },
  {
    id: 2,
    name: 'Sepatu Sneakers Casual',
    category: 'Fashion',
    price: 350000,
    stock: 25,
    rating: 4.7,
    reviewsCount: 58,
    description: 'Sepatu ringan dan empuk untuk aktivitas kuliah maupun jalan santai.',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500&auto=format&fit=crop&q=60',
  },
  {
    id: 3,
    name: 'Jam Tangan Minimalis',
    category: 'Aksesori',
    price: 750000,
    stock: 15,
    rating: 4.8,
    reviewsCount: 19,
    description: 'Jam tangan strap kulit sintetis premium tahan air dengan desain elegan.',
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=60',
  },
  {
    id: 4,
    name: 'Headphone Wireless ANC',
    category: 'Elektronik',
    price: 850000,
    stock: 8,
    rating: 4.6,
    reviewsCount: 31,
    description: 'Audio jernih dengan fitur Active Noise Cancelling dan baterai 30 jam.',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=60',
  },
  {
    id: 5,
    name: 'AC Inverter 1/2 PK Hemat Listrik',
    category: 'Elektronik',
    price: 3800000,
    stock: 6,
    rating: 4.9,
    reviewsCount: 14,
    description: 'AC pendingin ruangan hemat energi dengan teknologi inverter dan mode pendinginan cepat.',
    image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=500&auto=format&fit=crop&q=60',
  },
  {
    id: 6,
    name: 'Tas Ransel Kulit Premium',
    category: 'Aksesori',
    price: 450000,
    stock: 20,
    rating: 4.8,
    reviewsCount: 35,
    description: 'Tas ransel elegan berbahan kulit sintetis premium untuk kerja dan kuliah.',
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=60',
  },
]

const TINY_PIXEL_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChWGA60e6kgAAAABJRU5BrkJggg=='

function isValidImageUrl(url) {
  if (!url || typeof url !== 'string') return false
  const cleaned = url.trim()
  if (!cleaned) return false
  const compact = cleaned.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').replace(/\s+/g, '')
  if (compact === TINY_PIXEL_BASE64 || compact.length < 120) return false
  return true
}

export default function ProductDetailPage({ userId = 1 }) {
  const { id } = useParams()
  const navigate = useNavigate()

  const localProduct = CATALOG_PRODUCTS.find((item) => String(item.id) === String(id)) || null

  const [product, setProduct] = useState(localProduct)
  const [loading, setLoading] = useState(!localProduct)
  const [error, setError] = useState('')
  const [qty, setQty] = useState(1)
  const [submittingCart, setSubmittingCart] = useState(false)

  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [reviews, setReviews] = useState([])
  const [submittingReview, setSubmittingReview] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    let active = true
    const matchedLocal = CATALOG_PRODUCTS.find((item) => String(item.id) === String(id)) || null

    if (matchedLocal) {
      setProduct(matchedLocal)
      setLoading(false)
    } else {
      setLoading(true)
    }
    setError('')
    setStatusMessage('')

    async function loadDetail() {
      try {
        const [{ products }, latestReviews] = await Promise.allSettled([
          getCatalog(),
          getProductReviews(id),
        ])

        if (!active) return

        const remoteProducts =
          products.status === 'fulfilled' && Array.isArray(products.value?.products)
            ? products.value.products
            : []
        const matchedRemote =
          remoteProducts.find((item) => String(item.id) === String(id)) || null

        if (matchedLocal) {
          setProduct({
            ...matchedLocal,
            image: isValidImageUrl(matchedLocal.image)
              ? matchedLocal.image
              : CATALOG_PRODUCTS[0].image,
            reviews: Array.isArray(matchedRemote?.reviews) ? matchedRemote.reviews : [],
          })
        } else if (matchedRemote) {
          setProduct({
            ...matchedRemote,
            image: isValidImageUrl(matchedRemote.image)
              ? matchedRemote.image
              : CATALOG_PRODUCTS[0].image,
          })
        } else {
          setError('Produk tidak ditemukan.')
        }

        if (latestReviews.status === 'fulfilled' && Array.isArray(latestReviews.value)) {
          setReviews(latestReviews.value)
        } else if (Array.isArray(matchedRemote?.reviews)) {
          setReviews(matchedRemote.reviews)
        }
      } catch (err) {
        if (!active) return
        if (!matchedLocal) {
          setError(err?.message || 'Gagal memuat detail produk')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDetail()
    return () => {
      active = false
    }
  }, [id])

  const handleAddToCart = async () => {
    if (!product) return
    setSubmittingCart(true)
    setStatusMessage('')
    const amount = Math.max(1, Number(qty))

    const saveLocalCart = (note) => {
      const existingCart = JSON.parse(localStorage.getItem(`cart_user_${userId}`)) || []
      const itemIndex = existingCart.findIndex(
        (item) => String(item.product?.id ?? item.id) === String(product.id)
      )

      if (itemIndex > -1) {
        existingCart[itemIndex].quantity = Number(existingCart[itemIndex].quantity || 0) + amount
        existingCart[itemIndex].product = {
          ...existingCart[itemIndex].product,
          ...product,
        }
      } else {
        existingCart.push({
          id: Date.now(),
          product,
          quantity: amount,
        })
      }

      localStorage.setItem(`cart_user_${userId}`, JSON.stringify(existingCart))
      if (note) setStatusMessage(note)
    }

    try {
      await addToCart(userId, product.id, amount)
      saveLocalCart('')
      navigate('/cart')
    } catch (err) {
      saveLocalCart(
        `${err?.message || 'Cart service belum merespons'} — item disimpan ke keranjang lokal.`
      )
      navigate('/cart')
    } finally {
      setSubmittingCart(false)
    }
  }

  const handleSubmitReview = async (e) => {
    e.preventDefault()
    if (!comment.trim() || !product) return

    setSubmittingReview(true)
    setStatusMessage('')
    const newReviewPayload = {
      productId: product.id,
      userId,
      rating: Number(rating),
      comment: comment.trim(),
    }

    try {
      const created = await createReview(newReviewPayload)
      const formattedReview = {
        id: created?.id || created?._id || Date.now(),
        user_id: userId,
        rating: Number(rating),
        comment: comment.trim(),
        created_at: new Date().toISOString(),
      }
      setReviews((prev) => [formattedReview, ...prev])
      setComment('')
      setRating(5)
      setStatusMessage('Ulasan berhasil dikirim ke Review Service.')
    } catch (err) {
      const fallbackReview = {
        id: Date.now(),
        user_id: userId,
        rating: Number(rating),
        comment: comment.trim(),
        created_at: new Date().toISOString(),
      }
      setReviews((prev) => [fallbackReview, ...prev])
      setComment('')
      setRating(5)
      setStatusMessage(
        `${err?.message || 'Gagal menyimpan ke Review Service'} — ulasan ditampilkan sementara di sesi ini.`
      )
    } finally {
      setSubmittingReview(false)
    }
  }

  const averageRating = reviews.length
    ? (reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length).toFixed(1)
    : product?.rating ?? '-'

  if (loading) {
    return (
      <div className="container" style={{ padding: '2rem 0' }}>
        <p style={{ margin: 0, color: '#475569' }}>Memuat detail produk...</p>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="container" style={{ padding: '2rem 0' }}>
        <button
          type="button"
          onClick={() => navigate('/')}
          style={{ marginBottom: '1rem', padding: '0.5rem 0.9rem', background: '#f3f4f6', color: '#111827', border: '1px solid #d1d5db', borderRadius: '8px', cursor: 'pointer' }}
        >
          Kembali ke Katalog
        </button>
        <p style={{ color: '#dc2626', fontWeight: 600 }}>{error || 'Produk tidak ditemukan.'}</p>
      </div>
    )
  }

  return (
    <div className="container" style={{ padding: '1.5rem 0' }}>
      <button
        type="button"
        onClick={() => navigate('/')}
        style={{ marginBottom: '1.5rem', padding: '0.5rem 0.9rem', background: '#f3f4f6', color: '#111827', border: '1px solid #d1d5db', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
      >
        Kembali ke Katalog
      </button>

      {statusMessage && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', fontSize: '0.9rem' }}>
          {statusMessage}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', marginBottom: '2.5rem' }}>
        <div style={{ background: '#f8fafc', borderRadius: '12px', overflow: 'hidden', border: '1px solid #e2e8f0', minHeight: '260px' }}>
          <img
            src={product.image}
            alt={product.name}
            style={{ width: '100%', height: '100%', maxHeight: '360px', objectFit: 'cover', display: 'block' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <span style={{ alignSelf: 'flex-start', background: '#eef2ff', color: '#4f46e5', padding: '0.25rem 0.7rem', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 700 }}>
            {product.category || 'Katalog'}
          </span>

          <h1 style={{ margin: 0, fontSize: '1.75rem', color: '#0f172a' }}>{product.name}</h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', color: '#475569' }}>
            <span style={{ color: '#f59e0b', fontWeight: 700 }}>Rating:</span>
            <strong style={{ color: '#0f172a' }}>{averageRating}</strong>
            <span>({reviews.length} Ulasan)</span>
          </div>

          <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#059669' }}>
            Rp {Number(product.price || 0).toLocaleString('id-ID')}
          </div>

          <div style={{ fontSize: '0.88rem', color: '#64748b' }}>
            Stok tersedia: <strong style={{ color: '#0f172a' }}>{product.stock}</strong>
          </div>

          <p style={{ margin: '0.25rem 0', color: '#334155', lineHeight: 1.6 }}>
            {product.description}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
            <input
              type="number"
              min="1"
              max={Math.max(1, Number(product.stock || 99))}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
              style={{ width: '76px', padding: '0.55rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
            />
            <button
              type="button"
              disabled={submittingCart || Number(product.stock) <= 0}
              onClick={handleAddToCart}
              style={{ padding: '0.6rem 1.25rem', background: '#4f46e5', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
            >
              {submittingCart ? 'Menambahkan...' : 'Tambah ke Keranjang'}
            </button>
          </div>
        </div>
      </div>

      {/* FORM & DAFTAR ULASAN */}
      <section style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.75rem' }}>
        <h2 style={{ marginTop: 0, fontSize: '1.3rem', color: '#0f172a' }}>
          Ulasan Pembeli ({reviews.length})
        </h2>

        <form onSubmit={handleSubmitReview} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxWidth: '540px', marginBottom: '1.75rem' }}>
          <label style={{ fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>
            Rating (1 - 5)
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              style={{ display: 'block', marginTop: '0.35rem', padding: '0.45rem 0.65rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value={5}>5 - Sangat Baik</option>
              <option value={4}>4 - Baik</option>
              <option value={3}>3 - Cukup</option>
              <option value={2}>2 - Kurang</option>
              <option value={1}>1 - Buruk</option>
            </select>
          </label>

          <label style={{ fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>
            Komentar Ulasan
            <textarea
              rows={3}
              placeholder="Tulis pengalaman Anda menggunakan produk ini..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              style={{ display: 'block', width: '100%', marginTop: '0.35rem', padding: '0.6rem 0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
            />
          </label>

          <button
            type="submit"
            disabled={submittingReview}
            style={{ alignSelf: 'flex-start', padding: '0.55rem 1.15rem', background: '#0f172a', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
          >
            {submittingReview ? 'Mengirim...' : 'Kirim Ulasan'}
          </button>
        </form>

        {reviews.length === 0 ? (
          <p style={{ color: '#64748b' }}>Belum ada ulasan untuk produk ini.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {reviews.map((rev, idx) => (
              <div key={rev.id || rev._id || idx} style={{ padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#fff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem', fontSize: '0.88rem' }}>
                  <strong>User {rev.user_id || rev.userId || '-'}</strong>
                  <span style={{ color: '#f59e0b', fontWeight: 700 }}>Rating: {rev.rating}/5</span>
                </div>
                <p style={{ margin: 0, color: '#334155', fontSize: '0.92rem' }}>{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}