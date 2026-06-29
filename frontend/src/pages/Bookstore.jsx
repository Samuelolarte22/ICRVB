import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { fetchBooks, fetchBookCategories } from '../lib/api';
import { useCart, formatPrice } from '../lib/cart';
import { ShoppingCart, BookOpen } from 'lucide-react';

export default function Bookstore() {
  const [books, setBooks] = useState([]);
  const [cats, setCats] = useState([]);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const { add } = useCart();

  useEffect(() => {
    Promise.all([fetchBooks(), fetchBookCategories()])
      .then(([b, c]) => { setBooks(b); setCats(c); })
      .finally(() => setLoading(false));
  }, []);

  const filtered = active ? books.filter((b) => b.category === active) : books;

  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-5 py-12" data-testid="bookstore-page">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-primary)' }}>Recursos</p>
        <h1 className="font-serif-display text-4xl font-bold mb-2">Biblioteca</h1>
        <p className="text-sm mb-8" style={{ color: 'var(--c-text-muted)' }}>Libros y materiales reformados disponibles en la iglesia.</p>

        {cats.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-8 scroll-soft">
            <button onClick={() => setActive(null)} data-testid="cat-chip-all" className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium ${active === null ? 'text-white' : 'bg-white border'}`} style={active === null ? { background: 'var(--c-primary)' } : { borderColor: 'var(--c-border)' }}>
              Todos
            </button>
            {cats.map((c) => (
              <button key={c} onClick={() => setActive(c)} data-testid={`cat-chip-${c}`} className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium capitalize whitespace-nowrap ${active === c ? 'text-white' : 'bg-white border'}`} style={active === c ? { background: 'var(--c-primary)' } : { borderColor: 'var(--c-border)' }}>
                {c}
              </button>
            ))}
          </div>
        )}

        {loading && <p style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }} data-testid="books-empty">
            <BookOpen className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-text-muted)' }} />
            <p style={{ color: 'var(--c-text-muted)' }}>Aún no hay libros en este catálogo.</p>
          </div>
        )}

        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((b) => (
            <li key={b.book_id} className="group" data-testid={`book-card-${b.book_id}`}>
              <Link to={`/biblioteca/${b.book_id}`} className="block">
                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-white border" style={{ borderColor: 'var(--c-border)' }}>
                  {b.image ? (
                    <img src={b.image} alt={b.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: 'var(--c-surface)' }}>
                      <BookOpen className="h-10 w-10" style={{ color: 'var(--c-text-muted)' }} />
                    </div>
                  )}
                </div>
                <div className="mt-3">
                  {b.category && <p className="text-[10px] tracking-[0.2em] uppercase font-semibold mb-1 capitalize" style={{ color: 'var(--c-primary)' }}>{b.category}</p>}
                  <h3 className="font-serif-display text-base font-semibold leading-tight line-clamp-2">{b.title}</h3>
                  {b.author && <p className="text-xs mt-1" style={{ color: 'var(--c-text-muted)' }}>{b.author}</p>}
                  <p className="text-sm font-bold mt-2">{formatPrice(b.price, b.currency)}</p>
                </div>
              </Link>
              <button onClick={() => add(b)} data-testid={`add-cart-${b.book_id}`} className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold text-white" style={{ background: 'var(--c-primary)' }}>
                <ShoppingCart className="h-3.5 w-3.5" />Agregar
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
