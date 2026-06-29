import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { fetchSite, updateColors } from '../../lib/api';
import { ChevronLeft, Save, RotateCcw } from 'lucide-react';

const DEFAULTS = {
  primary: '#2C82C9',
  primary_dark: '#1F5F94',
  accent: '#4DA3DB',
  background: '#FFFFFF',
  surface: '#F5F7FA',
  border: '#E1E7EE',
  text: '#1A2733',
  text_muted: '#5A6B7B',
};

const FIELDS = [
  { key: 'primary', label: 'Primario (azul del logo)' },
  { key: 'primary_dark', label: 'Primario oscuro' },
  { key: 'accent', label: 'Acento' },
  { key: 'background', label: 'Fondo' },
  { key: 'surface', label: 'Superficie (paneles claros)' },
  { key: 'border', label: 'Borde' },
  { key: 'text', label: 'Texto' },
  { key: 'text_muted', label: 'Texto suave' },
];

export default function AdminColors() {
  const { user, loading, reloadSite } = useAuth();
  const navigate = useNavigate();
  const [colors, setColors] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    fetchSite().then((s) => setColors(s.colors));
  }, []);

  const apply = (key, value) => {
    setColors((c) => ({ ...c, [key]: value }));
    // Live preview
    const cssMap = {
      primary: '--c-primary',
      primary_dark: '--c-primary-dark',
      accent: '--c-accent',
      background: '--c-background',
      surface: '--c-surface',
      border: '--c-border',
      text: '--c-text',
      text_muted: '--c-text-muted',
    };
    document.documentElement.style.setProperty(cssMap[key], value);
  };

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      await updateColors(colors);
      await reloadSite();
      setMsg('Paleta guardada ✓');
    } catch (e) {
      setMsg(e?.response?.data?.detail || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const reset = () => setColors({ ...DEFAULTS });

  if (!colors) return <Layout><div className="p-20 text-center" style={{ color: 'var(--c-text-muted)' }}>Cargando...</div></Layout>;

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-5 py-10" data-testid="admin-colors">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Panel
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-2">Paleta de colores</h1>
        <p className="text-sm mb-8" style={{ color: 'var(--c-text-muted)' }}>
          Los cambios se previsualizan en vivo. Guarda para aplicarlos al sitio público.
        </p>

        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {FIELDS.map((f) => (
            <div key={f.key} className="p-4 rounded-2xl border bg-white" style={{ borderColor: 'var(--c-border)' }}>
              <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>{f.label}</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={colors[f.key]}
                  onChange={(e) => apply(f.key, e.target.value.toUpperCase())}
                  data-testid={`color-input-${f.key}`}
                  className="w-12 h-12 rounded-lg cursor-pointer border"
                  style={{ borderColor: 'var(--c-border)' }}
                />
                <input
                  type="text"
                  value={colors[f.key]}
                  onChange={(e) => apply(f.key, e.target.value)}
                  data-testid={`color-hex-${f.key}`}
                  className="flex-1 px-3 py-2 rounded-lg border bg-white font-mono text-sm focus:outline-none focus:ring-2"
                  style={{ borderColor: 'var(--c-border)' }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border p-6 mb-8" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
          <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: 'var(--c-text-muted)' }}>Vista previa</p>
          <div className="flex flex-wrap gap-3">
            <button className="px-4 py-2 rounded-full text-sm font-semibold text-white" style={{ background: 'var(--c-primary)' }}>Botón primario</button>
            <button className="px-4 py-2 rounded-full text-sm font-semibold border" style={{ borderColor: 'var(--c-border)' }}>Botón secundario</button>
            <span className="px-3 py-2 text-sm font-semibold" style={{ color: 'var(--c-primary)' }}>Enlace destacado</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button onClick={save} disabled={saving} data-testid="save-colors-button" className="px-5 py-3 rounded-full text-sm font-semibold text-white disabled:opacity-50" style={{ background: 'var(--c-primary)' }}>
            <Save className="inline h-4 w-4 mr-1.5" />{saving ? 'Guardando...' : 'Guardar paleta'}
          </button>
          <button onClick={reset} className="px-5 py-3 rounded-full text-sm font-semibold border" style={{ borderColor: 'var(--c-border)' }}>
            <RotateCcw className="inline h-4 w-4 mr-1.5" />Restablecer
          </button>
          {msg && <p className="text-sm" style={{ color: msg.includes('✓') ? 'var(--c-primary)' : '#dc2626' }}>{msg}</p>}
        </div>
      </div>
    </Layout>
  );
}
