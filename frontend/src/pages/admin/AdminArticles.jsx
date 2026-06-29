import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { fetchArticles, deleteArticle } from '../../lib/api';
import { ChevronLeft, Plus, Pencil, Trash2 } from 'lucide-react';

export default function AdminArticles() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [list, setList] = useState([]);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  const load = () => fetchArticles(true).then(setList);
  useEffect(() => { load(); }, []);

  const onDelete = async (id) => {
    if (!confirm('¿Eliminar este artículo?')) return;
    await deleteArticle(id);
    load();
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-5 py-10" data-testid="admin-articles">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Panel
        </Link>
        <div className="flex items-center justify-between mb-8">
          <h1 className="font-serif-display text-3xl font-bold">Artículos</h1>
          <Link to="/dashboard/articulos/nuevo" data-testid="new-article-button" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold text-white" style={{ background: 'var(--c-primary)' }}>
            <Plus className="h-4 w-4" />Nuevo
          </Link>
        </div>

        {list.length === 0 && (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
            <p style={{ color: 'var(--c-text-muted)' }}>No hay artículos.</p>
          </div>
        )}

        <ul className="space-y-3">
          {list.map((a) => (
            <li key={a.article_id} className="flex items-center gap-3 p-4 rounded-2xl bg-white border" style={{ borderColor: 'var(--c-border)' }} data-testid={`admin-article-${a.article_id}`}>
              <div className="flex-1 min-w-0">
                <p className="font-serif-display text-lg font-semibold truncate">{a.title}</p>
                <p className="text-xs" style={{ color: 'var(--c-text-muted)' }}>
                  {a.published ? '✓ Publicado' : '○ Borrador'} · {new Date(a.created_at).toLocaleDateString('es')}
                </p>
              </div>
              <button onClick={() => navigate(`/dashboard/articulos/${a.article_id}`)} className="p-2 rounded-full hover:bg-black/5"><Pencil className="h-4 w-4" /></button>
              <button onClick={() => onDelete(a.article_id)} className="p-2 rounded-full hover:bg-red-50 text-red-500"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
