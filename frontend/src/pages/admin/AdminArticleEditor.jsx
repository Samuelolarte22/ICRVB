import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { createArticle, updateArticle, fetchArticles } from '../../lib/api';
import { ChevronLeft, Save } from 'lucide-react';

export default function AdminArticleEditor() {
  const { user, loading } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = !!id;
  const [form, setForm] = useState({ title: '', summary: '', body: '', published: true });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!editing) return;
    fetchArticles(true).then((list) => {
      const a = list.find((x) => x.article_id === id);
      if (a) setForm({ title: a.title, summary: a.summary, body: a.body, published: a.published });
    });
  }, [id, editing]);

  const save = async () => {
    setSaving(true); setErr(null);
    try {
      if (editing) await updateArticle(id, form);
      else await createArticle(form);
      navigate('/dashboard/articulos');
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Error al guardar');
    } finally { setSaving(false); }
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-5 py-10" data-testid="article-editor">
        <Link to="/dashboard/articulos" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Artículos
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-8">{editing ? 'Editar artículo' : 'Nuevo artículo'}</h1>

        <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Título</label>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="article-title-input" className="w-full mb-5 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />

        <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Resumen (opcional)</label>
        <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} data-testid="article-summary-input" className="w-full mb-5 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />

        <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Cuerpo</label>
        <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={16} data-testid="article-body-input" className="w-full mb-5 px-4 py-3 rounded-xl border bg-white leading-relaxed" style={{ borderColor: 'var(--c-border)' }} />

        <label className="flex items-center gap-2 mb-8">
          <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} data-testid="article-published-checkbox" />
          <span className="text-sm">Publicado (visible al público)</span>
        </label>

        <div className="flex items-center gap-3">
          <button onClick={save} disabled={saving || !form.title.trim()} data-testid="save-article-button" className="px-5 py-3 rounded-full text-sm font-semibold text-white disabled:opacity-50" style={{ background: 'var(--c-primary)' }}>
            <Save className="inline h-4 w-4 mr-1.5" />{saving ? 'Guardando...' : 'Guardar'}
          </button>
          {err && <p className="text-sm text-red-600">{err}</p>}
        </div>
      </div>
    </Layout>
  );
}
