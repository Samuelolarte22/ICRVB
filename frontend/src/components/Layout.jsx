import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { LogOut, Menu, X, ShieldCheck, ShoppingCart } from 'lucide-react';

const NAV = [
  { to: '/', label: 'Inicio' },
  { to: '/himnario', label: 'Himnario' },
  { to: '/biblioteca', label: 'Biblioteca' },
  { to: '/articulos', label: 'Artículos' },
  { to: '/cursos', label: 'Cursos' },
  { to: '/sermones', label: 'Sermones' },
];

export default function Layout({ children, hideFooter = false }) {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const loc = useLocation();

  const goLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--c-background)', color: 'var(--c-text)' }}>
      <header className="sticky top-0 z-40 backdrop-blur border-b" style={{ background: 'rgba(255,255,255,0.92)', borderColor: 'var(--c-border)' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-5 h-16 flex items-center gap-2 sm:gap-3">
          <Link to="/" className="flex items-center gap-2 sm:gap-3 min-w-0" data-testid="brand-link">
            <img src="/logo.jpg" alt="IBR Vida Nueva" className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover flex-shrink-0" />
            <span className="font-serif-display text-base lg:text-lg font-semibold leading-tight hidden lg:block whitespace-nowrap" style={{ color: 'var(--c-text)' }}>
              IBR Vida Nueva
            </span>
          </Link>
          <nav className="hidden lg:flex items-center gap-1 ml-4">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                data-testid={`nav-${n.label.toLowerCase()}`}
                className={({ isActive }) =>
                  `px-3 py-2 text-sm font-medium rounded-full transition-colors whitespace-nowrap ${
                    isActive ? 'text-white' : 'hover:bg-black/5'
                  }`
                }
                style={({ isActive }) => isActive ? { background: 'var(--c-primary)' } : {}}
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex-1" />
          <Link to="/carrito" data-testid="cart-link" className="relative p-2 rounded-full hover:bg-black/5 flex-shrink-0" title="Carrito">
            <ShoppingCart className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full flex items-center justify-center text-white" style={{ background: 'var(--c-primary)' }} data-testid="cart-count">
                {count}
              </span>
            )}
          </Link>
          {user ? (
            <div className="flex items-center gap-2 flex-shrink-0">
              {user.role === 'admin' && (
                <Link
                  to="/dashboard"
                  data-testid="admin-link"
                  className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-full text-white"
                  style={{ background: 'var(--c-primary)' }}
                  title="Panel admin"
                >
                  <ShieldCheck className="h-4 w-4" />
                </Link>
              )}
              <img src={user.picture || '/logo.jpg'} alt={user.name} className="w-9 h-9 rounded-full border-2 object-cover flex-shrink-0" style={{ borderColor: 'var(--c-border)' }} />
              <button
                onClick={logout}
                data-testid="logout-button"
                className="hidden md:inline-flex p-2 rounded-full hover:bg-black/5"
                title="Cerrar sesión"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={goLogin}
              data-testid="login-button"
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold text-white whitespace-nowrap flex-shrink-0"
              style={{ background: 'var(--c-primary)' }}
            >
              Iniciar sesión
            </button>
          )}
          <button onClick={() => setOpen(!open)} className="lg:hidden p-2 flex-shrink-0" data-testid="mobile-menu-toggle">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <nav className="lg:hidden border-t" style={{ borderColor: 'var(--c-border)' }}>
            <div className="max-w-6xl mx-auto px-5 py-3 flex flex-col gap-1">
              {NAV.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.to === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `px-3 py-2 text-sm font-medium rounded-lg ${isActive ? 'text-white' : 'hover:bg-black/5'}`
                  }
                  style={({ isActive }) => isActive ? { background: 'var(--c-primary)' } : {}}
                >
                  {n.label}
                </NavLink>
              ))}
              {user ? (
                <>
                  {user.role === 'admin' && (
                    <Link to="/dashboard" onClick={() => setOpen(false)} className="px-3 py-2 text-sm font-semibold text-white rounded-lg" style={{ background: 'var(--c-primary)' }}>
                      Panel admin
                    </Link>
                  )}
                  <button onClick={() => { logout(); setOpen(false); }} className="text-left px-3 py-2 text-sm hover:bg-black/5 rounded-lg">
                    Cerrar sesión
                  </button>
                </>
              ) : (
                <button onClick={goLogin} className="px-3 py-2 text-sm font-semibold text-white rounded-lg" style={{ background: 'var(--c-primary)' }}>
                  Iniciar sesión
                </button>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {!hideFooter && (
        <footer className="border-t mt-16 py-10" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
          <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center gap-4 justify-between">
            <div className="flex items-center gap-3">
              <img src="/logo.jpg" alt="" className="w-8 h-8 rounded-full" />
              <p className="text-xs uppercase tracking-[0.25em] font-semibold" style={{ color: 'var(--c-text-muted)' }}>
                Iglesia Bautista Reformada Vida Nueva
              </p>
            </div>
            <p className="text-xs" style={{ color: 'var(--c-text-muted)' }}>Solus Christus · Soli Deo Gloria</p>
          </div>
        </footer>
      )}
    </div>
  );
}
