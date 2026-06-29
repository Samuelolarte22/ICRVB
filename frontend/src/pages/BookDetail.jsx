import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { fetchBook } from '../lib/api';
import { useCart, formatPrice } from '../lib/cart';
import { ChevronLeft, ShoppingCart, BookOpen } from 'lucide-react';

export default function BookDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);

  useEffect(() => { fetchBook(id).then(setBook).finally(() => setLoading(false)); }, [id]);

  const onAdd = () => { add(book); setAdded(true); setTimeout(() => setAdded(false), 1500); };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-5 py-10" data-testid="book-detail">
        <Link to="/biblioteca" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Biblioteca
        </Link>
        {loading && <p style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
        {book && (
          <div className="grid md:grid-cols-2 gap-10">
            <div className="aspect-[3/4] rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
              {book.image ? (
                <img src={book.image} alt={book.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <BookOpen className="h-16 w-16" style={{ color: 'var(--c-text-muted)' }} />
                </div>
              )}
            </div>
            <div>
              {book.category && <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2 capitalize" style={{ color: 'var(--c-primary)' }}>{book.category}</p>}
              <h1 className="font-serif-display text-3xl sm:text-4xl font-bold leading-tight mb-2" data-testid="book-title">{book.title}</h1>
              {book.author && <p className="text-sm mb-4" style={{ color: 'var(--c-text-muted)' }}>Por {book.author}</p>}
              <p className="text-3xl font-bold mb-6" style={{ color: 'var(--c-primary)' }} data-testid="book-price">
                {formatPrice(book.price, book.currency)}
              </p>
              <p className="text-base whitespace-pre-line mb-8" style={{ color: 'var(--c-text)' }}>{book.description || 'Sin descripción.'}</p>
              <div className="flex gap-3">
                <button onClick={onAdd} disabled={added} data-testid="add-cart-detail" className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold text-white disabled:opacity-70" style={{ background: 'var(--c-primary)' }}>
                  <ShoppingCart className="h-4 w-4" />{added ? 'Agregado ✓' : 'Agregar al carrito'}
                </button>
                <button onClick={() => { add(book); navigate('/carrito'); }} data-testid="buy-now" className="px-5 py-3 rounded-full text-sm font-semibold border" style={{ borderColor: 'var(--c-border)' }}>
                  Ir al carrito
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
