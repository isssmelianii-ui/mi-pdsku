import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { clearCart, getCart, removeCartItem } from '../api/cartApi'
import { CATALOG_PRODUCTS } from './ProductDetailPage'

function matchCatalogProduct(item, idx) {
  const pid = item.product_id ?? item.productId ?? item.product?.id
  const rawName = String(item.product?.name || item.name || '').trim().toLowerCase()

  const byId = CATALOG_PRODUCTS.find((p) => String(p.id) === String(pid))
  if (byId) {
    return {
      ...byId,
      price: Number(item.product?.price ?? item.price ?? byId.price),
    }
  }

  if (rawName) {
    const byName = CATALOG_PRODUCTS.find(
      (p) => p.name.toLowerCase().includes(rawName) || rawName.includes(p.name.toLowerCase())
    )
    if (byName) {
      return {
        ...byName,
        price: Number(item.product?.price ?? item.price ?? byName.price),
      }
    }
  }

  const fallback = CATALOG_PRODUCTS[idx % CATALOG_PRODUCTS.length]
  return {
    ...fallback,
    price: Number(item.product?.price ?? item.price ?? fallback.price),
  }
}

export default function CartPage({ userId = 1 }) {
  const [cartItems, setCartItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusMessage, setStatusMessage] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    let active = true

    async function loadCart() {
      setLoading(true)
      setStatusMessage('')
      try {
        const cartData = await getCart(userId)
        if (!active) return

        const rawItems = Array.isArray(cartData?.items)
          ? cartData.items
          : Array.isArray(cartData)
          ? cartData
          : []

        if (rawItems.length > 0) {
          const normalized = rawItems.map((item, idx) => {
            const productObj = matchCatalogProduct(item, idx)
            return {
              id: item.id ?? item.item_id ?? `${productObj.id}-${idx}`,
              product: productObj,
              quantity: Number(item.quantity ?? item.qty ?? 1),
            }
          })
          setCartItems(normalized)
        } else {
          const savedCart = JSON.parse(localStorage.getItem(`cart_user_${userId}`)) || []
          const syncedLocal = savedCart.map((item, idx) => ({
            ...item,
            product: matchCatalogProduct(item, idx),
          }))
          setCartItems(syncedLocal)
        }
      } catch {
        if (!active) return
        const savedCart = JSON.parse(localStorage.getItem(`cart_user_${userId}`)) || []
        const syncedLocal = savedCart.map((item, idx) => ({
          ...item,
          product: matchCatalogProduct(item, idx),
        }))
        setCartItems(syncedLocal)
      } finally {
        if (active) setLoading(false)
      }
    }

    loadCart()
    return () => {
      active = false
    }
  }, [userId])

  const handleRemove = async (cartId) => {
    setStatusMessage('')
    try {
      await removeCartItem(cartId)
    } catch {
      // Tetap perbarui tampilan lokal jika endpoint item tidak tersedia
    }
    const updatedCart = cartItems.filter((item) => item.id !== cartId)
    setCartItems(updatedCart)
    localStorage.setItem(`cart_user_${userId}`, JSON.stringify(updatedCart))
  }

  const handleCheckout = async () => {
    if (cartItems.length === 0) return

    const existingOrders = JSON.parse(localStorage.getItem(`orders_user_${userId}`)) || []
    const newOrder = {
      orderId: Math.floor(100000 + Math.random() * 900000),
      date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
      status: 'Pembayaran Berhasil',
      items: cartItems,
      total: totalPrice,
    }

    localStorage.setItem(`orders_user_${userId}`, JSON.stringify([newOrder, ...existingOrders]))

    try {
      await clearCart(userId)
    } catch {
      // Abaikan jika endpoint clear cart tidak dipakai
    }

    localStorage.removeItem(`cart_user_${userId}`)
    setCartItems([])
    setStatusMessage('Checkout berhasil! Pesanan dicatat ke riwayat.')
    navigate('/orders')
  }

  const totalPrice = cartItems.reduce((acc, item) => {
    const price = Number(item.product?.price || 0)
    const qty = Number(item.quantity || 1)
    return acc + price * qty
  }, 0)

  if (loading) {
    return (
      <div className="container" style={{ padding: '2rem 0' }}>
        <p style={{ margin: 0, color: '#475569' }}>Memuat keranjang belanja...</p>
      </div>
    )
  }

  return (
    <div className="container" style={{ padding: '2rem 0' }}>
      <h2>Keranjang Belanja Anda (User {userId})</h2>

      {statusMessage && (
        <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af' }}>
          {statusMessage}
        </div>
      )}

      {cartItems.length === 0 ? (
        <div style={{ marginTop: '1.5rem' }}>
          <div className="alert" style={{ background: '#f5f5f5', color: '#666', border: '1px solid #ddd' }}>
            Keranjang belanja Anda masih kosong.
          </div>
          <Link to="/" style={{ textDecoration: 'none', display: 'inline-block', marginTop: '1rem' }}>
            <button type="button">Mulai Belanja</button>
          </Link>
        </div>
      ) : (
        <div>
          <table className="cart-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Harga</th>
                <th>Jumlah</th>
                <th>Subtotal</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {cartItems.map((item) => (
                <tr key={item.id}>
                  <td style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <img
                      src={item.product?.image || CATALOG_PRODUCTS[0].image}
                      alt={item.product?.name || 'Produk'}
                      style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '6px' }}
                    />
                    <span style={{ fontWeight: '500' }}>{item.product?.name || 'Produk'}</span>
                  </td>
                  <td>Rp {Number(item.product?.price || 0).toLocaleString('id-ID')}</td>
                  <td>{item.quantity}</td>
                  <td className="price" style={{ fontSize: '1rem' }}>
                    Rp {Number((item.product?.price || 0) * (item.quantity || 1)).toLocaleString('id-ID')}
                  </td>
                  <td>
                    <button type="button" className="btn-danger" onClick={() => handleRemove(item.id)}>
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="cart-summary card" style={{ marginTop: '2rem' }}>
            <div>
              <span className="muted">Total Pembayaran:</span>
              <div className="price" style={{ fontSize: '1.5rem', marginTop: '0.25rem' }}>
                Rp {Number(totalPrice).toLocaleString('id-ID')}
              </div>
            </div>
            <button type="button" onClick={handleCheckout}>
              Lanjutkan ke Checkout
            </button>
          </div>
        </div>
      )}
    </div>
  )
}