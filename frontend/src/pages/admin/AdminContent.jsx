import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { fetchSite, updateSite } from '../../lib/api';
import { ChevronLeft, Save } from 'lucide-react';

export default function AdminContent() {
  const { user, loading, reloadSite } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    fetchSite().then((s) => setForm(s.content));
  }, []);

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await updateSite(form);
      await reloadSite();
      setMsg('Guardado ✓');
    } catch (e) {
      setMsg(e?.response?.data?.detail || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <Layout><div className="p-20 text-center" style={{ color: 'var(--c-text-muted)' }}>Cargando...</div></Layout>;

  const field = (label, key, opts = {}) => (
    <div className="mb-5">
      <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>{label}</label>
      {opts.textarea ? (
        <textarea
          value={form[key] || ''}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          rows={opts.rows || 6}
          data-testid={`content-${key}`}
          className="w-full px-4 py-3 rounded-xl border bg-white focus:outline-none focus:ring-2"
          style={{ borderColor: 'var(--c-border)' }}
        />
      ) : (
        <input
          type="text"
          value={form[key] || ''}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          data-testid={`content-${key}`}
          className="w-full px-4 py-3 rounded-xl border bg-white focus:outline-none focus:ring-2"
          style={{ borderColor: 'var(--c-border)' }}
        />
      )}
    </div>
  );

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-5 py-10" data-testid="admin-content">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Panel
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-8">Contenido del sitio</h1>

        <h2 className="font-serif-display text-lg font-semibold mb-3">Quiénes somos</h2>
        {field('Título', 'about_title')}
        {field('Cuerpo', 'about_body', { textarea: true, rows: 8 })}

        <h2 className="font-serif-display text-lg font-semibold mt-8 mb-3">En qué creemos</h2>
        {field('Título', 'beliefs_title')}
        {field('Cuerpo (usa **negrita** entre asteriscos dobles)', 'beliefs_body', { textarea: true, rows: 10 })}

        <h2 className="font-serif-display text-lg font-semibold mt-8 mb-3">Contacto y ubicación</h2>
        {field('Dirección', 'address')}
        {field('URL de Google Maps', 'maps_url')}
        {field('Horario de servicios', 'service_times')}
        {field('Teléfono', 'phone')}
        {field('Correo de contacto', 'email_contact')}

        <div className="flex items-center gap-3 mt-8">
          <button onClick={save} disabled={saving} data-testid="save-content-button" className="px-5 py-3 rounded-full text-sm font-semibold text-white disabled:opacity-50" style={{ background: 'var(--c-primary)' }}>
            <Save className="inline h-4 w-4 mr-1.5" />{saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
          {msg && <p className="text-sm" style={{ color: msg.includes('✓') ? 'var(--c-primary)' : '#dc2626' }}>{msg}</p>}
        </div>
      </div>
    </Layout>
  );
}
