import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { fetchSermons } from '../lib/api';
import { Tv, AlertCircle } from 'lucide-react';

export default function Sermons() {
  const [data, setData] = useState({ enabled: false, sermons: [] });
  const [loading, setLoading] = useState(true);
  useEffect(() => { fetchSermons().then(setData).finally(() => setLoading(false)); }, []);

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-5 py-12" data-testid="sermons-page">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-primary)' }}>Predicación</p>
        <h1 className="font-serif-display text-4xl font-bold mb-2">Sermones</h1>
        <p className="text-sm mb-10" style={{ color: 'var(--c-text-muted)' }}>Sermones del canal de YouTube de la iglesia con resúmenes por puntos.</p>

        {loading && <p style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
        {!loading && !data.enabled && (
          <div className="rounded-2xl border p-8 flex items-start gap-4" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }} data-testid="sermons-disabled">
            <AlertCircle className="h-6 w-6 flex-shrink-0 mt-1" style={{ color: 'var(--c-primary)' }} />
            <div>
              <h2 className="font-serif-display text-xl font-semibold mb-1">Próximamente</h2>
              <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>
                Este módulo se activa cuando un administrador configure la API key de YouTube.
                Mientras tanto, puedes ver las transmisiones en{' '}
                <a href="https://www.youtube.com/c/IglesiaCristianaReformadaVidaNueva" target="_blank" rel="noreferrer" className="underline font-semibold" style={{ color: 'var(--c-primary)' }}>
                  nuestro canal de YouTube
                </a>.
              </p>
            </div>
          </div>
        )}
        {!loading && data.enabled && data.sermons.length === 0 && (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
            <Tv className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-text-muted)' }} />
            <p style={{ color: 'var(--c-text-muted)' }}>Aún no hay sermones procesados.</p>
          </div>
        )}
      </div>
    </Layout>
  );
}
