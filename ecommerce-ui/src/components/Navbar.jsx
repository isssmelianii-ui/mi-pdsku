// src/components/Navbar.jsx
// Menu navigasi, nama user yang sedang login, dan tombol keluar.
import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()

  return (
    <header className="navbar">
      <nav>
        <strong>Toko Online</strong>
        <NavLink to="/" end>
          Produk
        </NavLink>
      </nav>
      <div className="navbar-actions">
        <NavLink className="cart-icon-link" to="/cart" aria-label="Keranjang" title="Keranjang">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 4h2l2.2 11h10.3l2.2-8H6" />
            <circle cx="9" cy="19" r="1.5" />
            <circle cx="17" cy="19" r="1.5" />
          </svg>
        </NavLink>
        {user ? (
          <div className="user">
            <span>
              {user.name}
              {user.role === 'admin' && ' (admin)'}
            </span>
            <button type="button" onClick={logout}>
              Keluar
            </button>
          </div>
        ) : (
          <NavLink to="/login">Masuk</NavLink>
        )}
      </div>
    </header>
  )
}
