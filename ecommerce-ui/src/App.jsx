import { useState } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import CartPage from './pages/CartPage'
import OrdersPage from './pages/OrdersPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProductListPage from './pages/ProductListPage'
import ReviewsPage from './pages/ReviewsPage'
import SettingsPage from './pages/SettingsPage'

export default function App() {
  const [userId, setUserId] = useState(() => Number(localStorage.getItem('userId')) || 1)

  function changeUser(value) {
    setUserId(value)
    localStorage.setItem('userId', String(value))
  }

  return (
    <div className="app-shell">
      {/* Navbar Atas */}
      <header className="top-navbar">
        <div className="navbar-inner">
          <div className="navbar-brand">
            <span className="brand-icon">🛍️</span>
            <div>
              <strong className="brand-title">Mi-PDSKU</strong>
              <span className="brand-sub">Microservices E-Commerce</span>
            </div>
          </div>

          <nav className="navbar-links">
            <NavLink to="/" end>Katalog</NavLink>
            <NavLink to="/cart">Keranjang</NavLink>
            <NavLink to="/orders">Pesanan</NavLink>
            <NavLink to="/reviews">Ulasan</NavLink>
            <NavLink to="/settings">Pengaturan</NavLink>
          </nav>

          <div className="navbar-user">
            <span className="badge" style={{ background: '#dcfce7', color: '#166534' }}>
              ● Sistem Online
            </span>
            <label htmlFor="active-user" className="user-label">Akun:</label>
            <select
              id="active-user"
              value={userId}
              onChange={(e) => changeUser(Number(e.target.value))}
            >
              <option value={1}>User 1 (Budi)</option>
              <option value={2}>User 2 (Siti)</option>
              <option value={3}>User 3 (Andi)</option>
            </select>
          </div>
        </div>
      </header>

      {/* Konten Utama */}
      <main className="main-content">
        <Routes>
          <Route path="/" element={<ProductListPage userId={userId} />} />
          <Route path="/products/:id" element={<ProductDetailPage userId={userId} />} />
          <Route path="/cart" element={<CartPage userId={userId} />} />
          <Route path="/orders" element={<OrdersPage userId={userId} />} />
          <Route path="/reviews" element={<ReviewsPage userId={userId} />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<p style={{ textAlign: 'center', padding: '3rem' }}>Halaman tidak ditemukan.</p>} />
        </Routes>
      </main>

      <footer className="app-footer">
        Mi-PDSKU Microservices • Sistem Informasi
      </footer>
    </div>
  )
}