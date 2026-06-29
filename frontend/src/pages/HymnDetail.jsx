import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Play, Music, Pencil } from 'lucide-react';
import { fetchHymn } from '../lib/api';
import { buildFlow } from '../lib/flow';
import { useAuth } from '../lib/auth';

const CHURCH_NAME = 'IGLESIA BAUTISTA REFORMADA VIDA NUEVA';

export default function HymnDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [hymn, setHymn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    fetchHymn(id)
      .then(setHymn)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" data-testid="loading">
        <p className="text-neutral-500">Cargando himno...</p>
      </div>
    );
  }
  if (error || !hymn) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-neutral-500">{error || 'Himno no encontrado'}</p>
        <Link to="/" className="text-black underline">
          Volver al índice
        </Link>
      </div>
    );
  }

  const flow = buildFlow(hymn.blocks);

  return (
    <div className="min-h-screen pb-32" data-testid="hymn-detail-page">
      <header className="sticky top-0 z-30 bg-[#FAFAFA]/85 backdrop-blur-md border-b border-[#E5E5E5]">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
          <Link
            to="/himnario"
            className="flex items-center gap-2 text-neutral-600 hover:text-black"
            data-testid="back-button"
          >
            <ChevronLeft className="h-5 w-5" />
            <span className="text-sm font-medium">Índice</span>
          </Link>
          <div className="text-center flex-1 min-w-0">
            <p className="text-[10px] tracking-[0.25em] uppercase text-neutral-500">
              {hymn.section}. {hymn.section_name}
            </p>
            <h1 className="font-serif-display text-lg font-semibold truncate">
              {hymn.id}. {hymn.title}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {user?.role === 'admin' && (
              <button
                onClick={() => navigate(`/dashboard/himnario/${hymn.id}`)}
                data-testid="edit-hymn-button"
                className="flex items-center gap-2 px-3 py-2.5 bg-white border border-[#E5E5E5] hover:border-black rounded-full font-medium text-sm active:scale-[0.97] transition-all"
                title="Editar (admin)"
              >
                <Pencil className="h-4 w-4" />
                <span className="hidden sm:inline">Editar</span>
              </button>
            )}
            <button
              onClick={() => navigate(`/presentar/${hymn.id}`)}
              data-testid="project-tv-button"
              className="flex items-center gap-2 px-4 py-2.5 text-white rounded-full font-medium text-sm hover:opacity-90 active:scale-[0.97] transition-all"
              style={{ background: 'var(--c-primary)' }}
            >
              <Play className="h-4 w-4 fill-white" />
              <span className="hidden sm:inline">Proyectar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 pt-8">
        {/* Title block */}
        <div className="mb-10 text-center">
          <p className="text-xs tracking-[0.3em] uppercase text-neutral-500 mb-3">
            Himno {hymn.id}
          </p>
          <h2
            className="font-serif-display text-3xl sm:text-5xl font-semibold leading-tight text-[#1A1A1A]"
            data-testid="hymn-title"
          >
            {hymn.title}
          </h2>
          <div className="flex items-center justify-center gap-2 mt-4 text-neutral-400">
            <Music className="h-4 w-4" />
            <span className="text-xs uppercase tracking-widest">{hymn.section_name}</span>
          </div>
        </div>

        {/* Blocks (raw) */}
        <div className="space-y-7" data-testid="hymn-blocks">
          {hymn.blocks.map((b, idx) => (
            <div key={idx} className="rounded-2xl bg-white border border-[#E5E5E5] p-5 sm:p-7">
              <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-neutral-500 mb-3">
                {b.type === 'chorus' ? b.label : `Estrofa ${b.label}`}
              </p>
              <div
                className={`text-lg sm:text-xl leading-relaxed whitespace-pre-line ${
                  b.type === 'chorus'
                    ? 'italic text-[#1A1A1A] border-l-2 border-black pl-4'
                    : 'text-[#1A1A1A]'
                }`}
              >
                {b.lines.join('\n')}
              </div>
            </div>
          ))}
        </div>

        {/* Refs */}
        {hymn.refs && hymn.refs.length > 0 && (
          <p className="mt-8 text-center text-xs text-neutral-400">
            {hymn.refs.join(' · ')}
          </p>
        )}

        {/* Presentation flow preview */}
        <div className="mt-12 p-6 rounded-2xl bg-white border border-[#E5E5E5]">
          <p className="text-[10px] tracking-[0.25em] uppercase font-semibold text-neutral-500 mb-3">
            Orden en presentación
          </p>
          <ol className="flex flex-wrap gap-2">
            {flow.map((b, i) => (
              <li
                key={i}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                  b.type === 'chorus'
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-[#1A1A1A] border-[#E5E5E5]'
                }`}
              >
                {b.type === 'chorus' ? b.label : `Estrofa ${b.label}`}
              </li>
            ))}
          </ol>
        </div>
      </main>

      <footer className="max-w-3xl mx-auto px-5 mt-12 text-center">
        <p className="text-[10px] tracking-[0.25em] uppercase text-neutral-400">
          {CHURCH_NAME}
        </p>
      </footer>
    </div>
  );
}
