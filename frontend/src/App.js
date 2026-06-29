import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { CartProvider } from './lib/cart';
import { authSession } from './lib/api';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Hymnal from './pages/Hymnal';
import HymnDetail from './pages/HymnDetail';
import Presentation from './pages/Presentation';
import Articles from './pages/Articles';
import ArticleDetail from './pages/ArticleDetail';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import Sermons from './pages/Sermons';
import Bookstore from './pages/Bookstore';
import BookDetail from './pages/BookDetail';
import Cart from './pages/Cart';
import Dashboard from './pages/admin/Dashboard';
import AdminContent from './pages/admin/AdminContent';
import AdminColors from './pages/admin/AdminColors';
import AdminArticles from './pages/admin/AdminArticles';
import AdminArticleEditor from './pages/admin/AdminArticleEditor';
import AdminCourses from './pages/admin/AdminCourses';
import AdminCourseEditor from './pages/admin/AdminCourseEditor';
import AdminHymnal from './pages/admin/AdminHymnal';
import HymnEditor from './pages/HymnEditor';
import AdminUsers from './pages/admin/AdminUsers';
import AdminBooks from './pages/admin/AdminBooks';
import AdminBookEditor from './pages/admin/AdminBookEditor';
import AdminOrders from './pages/admin/AdminOrders';
import './App.css';

function AuthCallback() {
  const navigate = useNavigate();
  const { refresh, reloadSite } = useAuth();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    const hash = window.location.hash;
    const m = hash.match(/session_id=([^&]+)/);
    if (!m) { navigate('/', { replace: true }); return; }
    const sid = m[1];
    (async () => {
      try {
        await authSession(sid);
        await refresh();
        await reloadSite();
      } catch (e) {
        console.error('auth/session failed', e);
      }
      // Clean URL fragment and go to home
      window.history.replaceState({}, '', window.location.pathname);
      navigate('/', { replace: true });
    })();
  }, [navigate, refresh, reloadSite]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>Iniciando sesión...</p>
    </div>
  );
}

function ColorBridge() {
  const { site } = useAuth();
  useEffect(() => {
    if (!site) return;
    const c = site.colors || {};
    const root = document.documentElement;
    Object.entries({
      '--c-primary': c.primary,
      '--c-primary-dark': c.primary_dark,
      '--c-accent': c.accent,
      '--c-background': c.background,
      '--c-surface': c.surface,
      '--c-border': c.border,
      '--c-text': c.text,
      '--c-text-muted': c.text_muted,
    }).forEach(([k, v]) => { if (v) root.style.setProperty(k, v); });
  }, [site]);
  return null;
}

function AppRouter() {
  const loc = useLocation();
  if (loc.hash?.includes('session_id=')) return <AuthCallback />;
  return (
    <>
      <ColorBridge />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/himnario" element={<Hymnal />} />
        <Route path="/himno/:id" element={<HymnDetail />} />
        <Route path="/presentar/:id" element={<Presentation />} />
        <Route path="/articulos" element={<Articles />} />
        <Route path="/articulos/:slug" element={<ArticleDetail />} />
        <Route path="/cursos" element={<Courses />} />
        <Route path="/cursos/:id" element={<CourseDetail />} />
        <Route path="/sermones" element={<Sermons />} />
        <Route path="/biblioteca" element={<Bookstore />} />
        <Route path="/biblioteca/:id" element={<BookDetail />} />
        <Route path="/carrito" element={<Cart />} />
        {/* Admin */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/dashboard/contenido" element={<AdminContent />} />
        <Route path="/dashboard/colores" element={<AdminColors />} />
        <Route path="/dashboard/articulos" element={<AdminArticles />} />
        <Route path="/dashboard/articulos/nuevo" element={<AdminArticleEditor />} />
        <Route path="/dashboard/articulos/:id" element={<AdminArticleEditor />} />
        <Route path="/dashboard/cursos" element={<AdminCourses />} />
        <Route path="/dashboard/cursos/nuevo" element={<AdminCourseEditor />} />
        <Route path="/dashboard/cursos/:id" element={<AdminCourseEditor />} />
        <Route path="/dashboard/himnario" element={<AdminHymnal />} />
        <Route path="/dashboard/himnario/:id" element={<HymnEditor />} />
        <Route path="/dashboard/biblioteca" element={<AdminBooks />} />
        <Route path="/dashboard/biblioteca/nuevo" element={<AdminBookEditor />} />
        <Route path="/dashboard/biblioteca/:id" element={<AdminBookEditor />} />
        <Route path="/dashboard/pedidos" element={<AdminOrders />} />
        <Route path="/dashboard/admins" element={<AdminUsers />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
