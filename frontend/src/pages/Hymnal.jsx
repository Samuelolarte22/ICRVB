import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronRight, X } from 'lucide-react';
import Layout from '../components/Layout';
import { fetchSections, fetchHymns } from '../lib/api';

export default function Hymnal() {
  const [sections, setSections] = useState([]);
  const [hymns, setHymns] = useState([]);
  const [query, setQuery] = useState('');
  const [activeSection, setActiveSection] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchSections(), fetchHymns()])
      .then(([s, h]) => { setSections(s); setHymns(h); })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let list = hymns;
    if (activeSection) list = list.filter((h) => h.section === activeSection);
    const q = query.trim();
    if (q) {
      const norm = (s) => s.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase();
      const nq = norm(q);
      list = list.filter((h) => norm(h.title).includes(nq) || norm(h.id).includes(nq));
    }
    return list;
  }, [hymns, activeSection, query]);

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-5 py-10" data-testid="hymnal-page">
        <header className="mb-8">
          <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-primary)' }}>Himnario · 2026</p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold">245 himnos para la adoración</h1>
        </header>

        <div className="sticky top-16 z-30 -mx-5 px-5 py-3 backdrop-blur" style={{ background: 'rgba(255,255,255,0.92)' }}>
          <div className="relative mb-3">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5" style={{ color: 'var(--c-text-muted)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por título o índice (ej: A3, GLORIA)..."
              data-testid="search-input"
              className="w-full h-12 pl-12 pr-12 text-base rounded-2xl border bg-white focus:outline-none focus:ring-2"
              style={{ borderColor: 'var(--c-border)' }}
            />
            {query && (
              <button onClick={() => setQuery('')} data-testid="clear-search-button" className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-black/5">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 scroll-soft">
            <button onClick={() => setActiveSection(null)} data-testid="section-chip-all" className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium ${activeSection === null ? 'text-white' : 'bg-white hover:bg-black/5 border'}`} style={activeSection === null ? { background: 'var(--c-primary)' } : { borderColor: 'var(--c-border)' }}>
              Todos
            </button>
            {sections.map((s) => (
              <button key={s.letter} onClick={() => setActiveSection(s.letter)} data-testid={`section-chip-${s.letter}`} className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap ${activeSection === s.letter ? 'text-white' : 'bg-white hover:bg-black/5 border'}`} style={activeSection === s.letter ? { background: 'var(--c-primary)' } : { borderColor: 'var(--c-border)' }}>
                <span className="font-serif-display italic mr-1.5 font-semibold">{s.letter}.</span>{s.name}
              </button>
            ))}
          </div>
        </div>

        <main className="mt-6">
          {loading && <p className="text-center py-10" style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
          {!loading && filtered.length === 0 && (
            <div className="text-center py-16" data-testid="empty-state">
              <p style={{ color: 'var(--c-text-muted)' }}>No se encontraron himnos.</p>
            </div>
          )}
          {!loading && (
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((h) => (
                <li key={h.id}>
                  <Link to={`/himno/${h.id}`} data-testid={`hymn-list-item-${h.id}`} className="group flex items-center gap-4 p-4 rounded-2xl bg-white border hover:shadow-sm active:scale-[0.99] transition-all" style={{ borderColor: 'var(--c-border)' }}>
                    <div className="flex-shrink-0 w-14 h-14 flex items-center justify-center rounded-xl text-white" style={{ background: 'var(--c-primary)' }}>
                      <div className="text-center">
                        <div className="text-[10px] font-serif-display italic font-semibold leading-none">{h.section}</div>
                        <div className="text-lg font-bold leading-none mt-0.5">{h.number}</div>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[15px] leading-snug truncate">{h.title}</p>
                      <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--c-text-muted)' }}>
                        {h.section_name}
                        {h.has_chorus && <span className="ml-2">· con coro</span>}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 flex-shrink-0" style={{ color: 'var(--c-text-muted)' }} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </main>
      </div>
    </Layout>
  );
}
