import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { fetchBooks, deleteBook } from '../../lib/api';
import { formatPrice } from '../../lib/cart';
import { ChevronLeft, Plus, Pencil, Trash2, BookOpen, Receipt } from 'lucide-react';

export default function AdminBooks() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [list, setList] = useState([]);
  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  const load = () => fetchBooks().then(setList);
  useEffect(() => { load(); }, []);

  const onDelete = async (id) => {
    if (!confirm('¿Eliminar este libro?')) return;
    await deleteBook(id);
    load();
  };

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-5 py-10" data-testid="admin-books">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Panel
        </Link>
        <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
          <h1 className="font-serif-display text-3xl font-bold">Biblioteca</h1>
          <div className="flex gap-2">
            <Link to="/dashboard/pedidos" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold border" style={{ borderColor: 'var(--c-border)' }} data-testid="orders-link">
              <Receipt className="h-4 w-4" /> Pedidos
            </Link>
            <Link to="/dashboard/biblioteca/nuevo" data-testid="new-book-button" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-white" style={{ background: 'var(--c-primary)' }}>
              <Plus className="h-4 w-4" />Nuevo libro
            </Link>
          </div>
        </div>

        {list.length === 0 && (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
            <BookOpen className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-text-muted)' }} />
            <p style={{ color: 'var(--c-text-muted)' }}>Aún no hay libros. Crea el primero.</p>
          </div>
        )}

        <ul className="grid sm:grid-cols-2 gap-3">
          {list.map((b) => (
            <li key={b.book_id} className="flex gap-3 p-3 rounded-2xl bg-white border" style={{ borderColor: 'var(--c-border)' }} data-testid={`admin-book-${b.book_id}`}>
              <div className="w-16 h-20 rounded-lg overflow-hidden flex-shrink-0" style={{ background: 'var(--c-surface)' }}>
                {b.image ? <img src={b.image} alt="" className="w-full h-full object-cover" /> : <BookOpen className="h-6 w-6 m-auto mt-7" style={{ color: 'var(--c-text-muted)' }} />}
              </div>
              <div className="flex-1 min-w-0">
                {b.category && <p className="text-[10px] uppercase tracking-wider font-semibold capitalize" style={{ color: 'var(--c-primary)' }}>{b.category}</p>}
                <p className="font-serif-display text-base font-semibold truncate">{b.title}</p>
                <p className="text-sm font-bold mt-1">{formatPrice(b.price, b.currency)}</p>
              </div>
              <div className="flex flex-col gap-1">
                <button onClick={() => navigate(`/dashboard/biblioteca/${b.book_id}`)} className="p-2 rounded-full hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => onDelete(b.book_id)} className="p-2 rounded-full hover:bg-red-50 text-red-500"><Trash2 className="h-4 w-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
