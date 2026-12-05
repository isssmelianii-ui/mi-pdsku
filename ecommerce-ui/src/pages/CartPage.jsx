// src/pages/CartPage.jsx
// Halaman keranjang: isi dari cart-service, nama dan harga dari product-service.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getCartDetail } from '../api/aggregate'
import { clearCart, removeCartItem, updateCartItem } from '../api/cartApi'
import { useAuth } from '../auth/AuthContext'
import AsyncView from '../components/AsyncView'
import ProductImage from '../components/ProductImage'
import { useAsync } from '../hooks/useAsync'
import { describeError, formatRupiah } from '../utils/format'

export default function CartPage() {
  const { user } = useAuth()
  const userId = user.id // halaman ini hanya bisa dibuka setelah login (lihat RequireAuth)
  const { loading, data, error, reload } = useAsync(() => getCartDetail(userId), [userId])
  const [actionError, setActionError] = useState(null)

  // Menjalankan aksi ke cart-service, lalu memuat ulang keranjang kalau berhasil.
  async function run(action) {
    setActionError(null)
    try {
      await action()
      reload()
    } catch (err) {
      setActionError(err)
    }
  }

  function increaseQuantity(item) {
    const stock = Number(item.product?.stock)
    if (!item.product || !Number.isInteger(stock) || stock < 0) {
      setActionError(new Error('Stok produk tidak tersedia. Coba muat ulang keranjang.'))
      return
    }

    if (item.quantity >= stock) {
      setActionError(new Error(`Stok melebihi batas. Stok tersedia ${stock} unit.`))
      return
    }

    run(() => updateCartItem(item.id, item.quantity + 1))
  }

  return (
    <section className="cart-page">
      <header className="cart-page-header">
        <div>
          <p className="section-eyebrow">Pesanan Anda</p>
          <h1>Keranjang belanja</h1>
          <p className="cart-page-subtitle">
            {user?.name ? `Halo, ${user.name}. ` : ''}Periksa produk dan jumlah sebelum melanjutkan.
          </p>
        </div>
        {data?.items.length > 0 && (
          <span className="cart-item-count">{data.items.length} produk</span>
        )}
      </header>
      {actionError && (
        <p className="alert alert-error" role="alert">
          {describeError(actionError)}
        </p>
      )}
      <AsyncView loading={loading} error={error} onRetry={reload}>
        {data && data.items.length === 0 && (
          <div className="cart-empty-state">
            <span className="cart-empty-icon" aria-hidden="true">🛒</span>
            <h2>Keranjang masih kosong</h2>
            <p className="muted">Produk yang Anda pilih akan tampil di sini.</p>
            <Link className="cart-continue-button" to="/">
              Mulai belanja
            </Link>
          </div>
        )}
        {data && data.items.length > 0 && (
          <div className="cart-content">
            <div className="cart-table-wrap">
              <table className="cart-table">
                <thead>
                  <tr>
                    <th>Produk</th>
                    <th>Harga</th>
                    <th>Jumlah</th>
                    <th>Subtotal</th>
                    <th><span className="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="cart-product">
                          <div className="cart-product-thumbnail">
                            {item.product ? (
                              <ProductImage
                                image={item.product.image}
                                name={item.product.name}
                                className="cart-product-image"
                              />
                            ) : (
                              <span className="cart-product-unavailable">?</span>
                            )}
                          </div>
                          <div className="cart-product-info">
                            <strong>
                              {item.product ? item.product.name : 'Produk tidak tersedia'}
                            </strong>
                            {item.product && (
                              <small>
                                Stok tersedia: {item.product.stock} unit
                              </small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>{item.product ? formatRupiah(item.product.price) : '-'}</td>
                      <td>
                        <div className="cart-quantity-control">
                          <button
                            type="button"
                            aria-label="Kurangi jumlah"
                            disabled={item.quantity <= 1}
                            onClick={() => run(() => updateCartItem(item.id, item.quantity - 1))}
                          >
                            −
                          </button>
                          <span aria-live="polite">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Tambah jumlah"
                            disabled={!item.product}
                            onClick={() => increaseQuantity(item)}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="cart-line-total">
                        {item.product
                          ? formatRupiah(Number(item.product.price) * item.quantity)
                          : '-'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="cart-remove-button"
                          onClick={() => run(() => removeCartItem(item.id))}
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="cart-summary">
              <div>
                <span className="muted">Total belanja</span>
                <strong>{formatRupiah(data.totalPrice)}</strong>
              </div>
              <button
                type="button"
                className="cart-clear-button"
                onClick={() => run(() => clearCart(userId))}
              >
                Kosongkan keranjang
              </button>
            </footer>
          </div>
        )}
      </AsyncView>
    </section>
  )
}
