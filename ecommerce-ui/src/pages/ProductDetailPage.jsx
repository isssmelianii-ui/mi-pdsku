// src/pages/ProductDetailPage.jsx
// Halaman detail: informasi produk, tombol masuk keranjang, dan daftar review.
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getProductDetail } from '../api/aggregate'
import { addToCart } from '../api/cartApi'
import { deleteProduct } from '../api/productApi'
import { useAuth } from '../auth/AuthContext'
import AsyncView from '../components/AsyncView'
import ProductImage from '../components/ProductImage'
import ReviewForm from '../components/ReviewForm'
import StarRating from '../components/StarRating'
import { useAsync } from '../hooks/useAsync'
import { describeError, formatRupiah } from '../utils/format'

export default function ProductDetailPage() {
  const { id } = useParams() // nilai :id dari alamat /products/:id
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { loading, data, error, reload } = useAsync(() => getProductDetail(id), [id])

  // Jumlah disimpan sebagai teks, supaya kolomnya bisa dikosongkan saat mengetik.
  const [quantity, setQuantity] = useState('1')
  const [cartMessage, setCartMessage] = useState(null)

  async function handleAddToCart() {
    // Belum login: arahkan ke halaman login, lalu kembali ke produk ini.
    if (!user) {
      navigate('/login', { state: { from: location.pathname } })
      return
    }

    const amount = Number(quantity)
    const stock = Number(data?.product.stock)
    if (!Number.isSafeInteger(amount) || amount < 1) {
      setCartMessage({ type: 'error', text: 'Jumlah harus berupa bilangan bulat minimal 1.' })
      return
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setCartMessage({ type: 'error', text: 'Informasi stok produk tidak tersedia.' })
      return
    }
    if (amount > stock) {
      setCartMessage({
        type: 'error',
        text: `Stok melebihi batas. Stok tersedia ${stock} unit.`,
      })
      return
    }

    try {
      await addToCart(user.id, Number(id), amount)
      setCartMessage({ type: 'success', text: 'Produk masuk ke keranjang.' })
    } catch (err) {
      setCartMessage({ type: 'error', text: describeError(err) })
    }
  }

  async function handleDelete() {
    try {
      await deleteProduct(id)
      navigate('/')
    } catch (err) {
      setCartMessage({ type: 'error', text: describeError(err) })
    }
  }

  return (
    <section className="product-detail-page">
      <Link className="back-link" to="/">
        &larr; Kembali ke daftar produk
      </Link>
      <AsyncView loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="product-detail-grid">
            <article className="product-detail-card">
              <div className="product-detail-image">
                <ProductImage
                  key={data.product.id}
                  image={data.product.image}
                  name={data.product.name}
                />
              </div>
              <div className="product-detail-info">
                <span className="badge">Produk pilihan</span>
                <h1>{data.product.name}</h1>
                <p className="product-description">{data.product.description}</p>
                <div className="product-detail-meta">
                  <p className="price">{formatRupiah(data.product.price)}</p>
                  <p className="muted">Stok: {data.product.stock}</p>
                </div>
                {data.reviews && (
                  <StarRating
                    average={data.reviews.summary.average_rating}
                    total={data.reviews.summary.total_reviews}
                  />
                )}
                <div className="actions">
                  <input
                    type="number"
                    min="1"
                    max={data.product.stock}
                    step="1"
                    value={quantity}
                    aria-label="Jumlah"
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                  <button type="button" onClick={handleAddToCart}>
                    Masukkan ke keranjang
                  </button>
                  {user?.role === 'admin' && (
                    <button type="button" className="danger" onClick={handleDelete}>
                      Hapus produk
                    </button>
                  )}
                </div>
                {cartMessage && (
                  <p className={`alert alert-${cartMessage.type}`}>{cartMessage.text}</p>
                )}
              </div>
            </article>

            <section className="product-reviews">
              <header className="product-reviews-header">
                <div>
                  <p className="section-eyebrow">Pendapat pelanggan</p>
                  <h2>Ulasan produk</h2>
                </div>
                {data.reviews && (
                  <StarRating
                    average={data.reviews.summary.average_rating}
                    total={data.reviews.summary.total_reviews}
                  />
                )}
              </header>
              {data.reviews ? (
                <ul className="product-review-list">
                  {data.reviews.reviews.map((review) => (
                    <li className="product-review-card" key={review.id}>
                      <StarRating average={review.rating} total={1} compact />
                      <p>{review.comment}</p>
                      <small className="muted">
                        User {review.user_id},{' '}
                        {new Date(review.created_at).toLocaleDateString('id-ID')}
                      </small>
                    </li>
                  ))}
                  {data.reviews.reviews.length === 0 && (
                    <li className="muted">Belum ada ulasan. Jadilah yang pertama!</li>
                  )}
                </ul>
              ) : (
                <p className="alert alert-error">Ulasan tidak dapat dimuat saat ini.</p>
              )}
              <ReviewForm productId={Number(id)} onCreated={reload} />
            </section>
          </div>
        )}
      </AsyncView>
    </section>
  )
}
