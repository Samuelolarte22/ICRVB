import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { createBook, updateBook, fetchBook, fetchBookCategories } from '../../lib/api';
import { ChevronLeft, Save, ImagePlus, X, BookOpen } from 'lucide-react';

const SUGGESTED = ['adoración', 'familia', 'doctrina', 'discipulado', 'niños', 'biografía', 'devocional', 'comentario'];

export default function AdminBookEditor() {
  const { user, loading } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = !!id;
  const fileInput = useRef(null);
  const [form, setForm] = useState({
    title: '', description: '', price: 0, currency: 'COP', category: '',
    image: '', author: '', available: true, stock: 0,
  });
  const [existingCats, setExistingCats] = useState([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    fetchBookCategories().then(setExistingCats);
    if (editing) {
      fetchBook(id).then((b) => setForm({
        title: b.title || '', description: b.description || '', price: b.price || 0,
        currency: b.currency || 'COP', category: b.category || '', image: b.image || '',
        author: b.author || '', available: b.available !== false, stock: b.stock || 0,
      }));
    }
  }, [id, editing]);

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      setErr('La imagen no puede pesar más de 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((p) => ({ ...p, image: reader.result }));
    reader.readAsDataURL(f);
  };

  const save = async () => {
    setSaving(true); setErr(null);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        category: form.category.trim().toLowerCase(),
        price: parseFloat(form.price) || 0,
        stock: parseInt(form.stock) || 0,
      };
      if (editing) await updateBook(id, payload); else await createBook(payload);
      navigate('/dashboard/biblioteca');
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Error al guardar');
    } finally { setSaving(false); }
  };

  const allCats = [...new Set([...SUGGESTED, ...existingCats])];

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-5 py-10" data-testid="book-editor">
        <Link to="/dashboard/biblioteca" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Biblioteca
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-8">{editing ? 'Editar libro' : 'Nuevo libro'}</h1>

        <div className="grid sm:grid-cols-[180px,1fr] gap-6 mb-6">
          <div>
            <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Portada</label>
            <div className="aspect-[3/4] rounded-xl overflow-hidden border relative" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
              {form.image ? (
                <>
                  <img src={form.image} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => setForm({ ...form, image: '' })} className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white"><X className="h-3 w-3" /></button>
                </>
              ) : (
                <button onClick={() => fileInput.current?.click()} data-testid="upload-image-button" className="w-full h-full flex flex-col items-center justify-center gap-2 hover:bg-black/5">
                  <ImagePlus className="h-8 w-8" style={{ color: 'var(--c-text-muted)' }} />
                  <span className="text-xs" style={{ color: 'var(--c-text-muted)' }}>Subir imagen</span>
                </button>
              )}
              <input ref={fileInput} type="file" accept="image/*" onChange={onFile} className="hidden" data-testid="image-input" />
            </div>
          </div>
          <div>
            <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Título</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="book-title-input" className="w-full mb-4 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />

            <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Autor</label>
            <input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} data-testid="book-author-input" className="w-full mb-4 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />

            <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Categoría</label>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} data-testid="book-category-input" placeholder="adoración, familia, doctrina..." list="cats" className="w-full mb-2 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
            <datalist id="cats">
              {allCats.map((c) => <option key={c} value={c} />)}
            </datalist>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {allCats.slice(0, 8).map((c) => (
                <button key={c} onClick={() => setForm({ ...form, category: c })} className="text-[11px] px-2 py-1 rounded-full bg-white border capitalize" style={{ borderColor: 'var(--c-border)' }}>{c}</button>
              ))}
            </div>
          </div>
        </div>

        <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Descripción</label>
        <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={6} data-testid="book-description-input" className="w-full mb-5 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />

        <div className="grid sm:grid-cols-3 gap-4 mb-6">
          <div>
            <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Precio final</label>
            <input type="number" min="0" step="100" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} data-testid="book-price-input" className="w-full px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
          </div>
          <div>
            <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Moneda</label>
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="w-full px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }}>
              <option value="COP">COP</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="MXN">MXN</option>
              <option value="ARS">ARS</option>
              <option value="CLP">CLP</option>
              <option value="PEN">PEN</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Stock (opcional)</label>
            <input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="w-full px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
          </div>
        </div>

        <label className="flex items-center gap-2 mb-8">
          <input type="checkbox" checked={form.available} onChange={(e) => setForm({ ...form, available: e.target.checked })} data-testid="book-available-checkbox" />
          <span className="text-sm">Disponible en la biblioteca (visible al público)</span>
        </label>

        <div className="flex items-center gap-3">
          <button onClick={save} disabled={saving || !form.title.trim()} data-testid="save-book-button" className="px-5 py-3 rounded-full text-sm font-semibold text-white disabled:opacity-50" style={{ background: 'var(--c-primary)' }}>
            <Save className="inline h-4 w-4 mr-1.5" />{saving ? 'Guardando...' : 'Guardar libro'}
          </button>
          {err && <p className="text-sm text-red-600">{err}</p>}
        </div>
      </div>
    </Layout>
  );
}
