import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, BookOpen, ChevronRight, X } from 'lucide-react';
import { fetchSections, fetchHymns } from '../lib/api';

const CHURCH_NAME = 'IGLESIA BAUTISTA REFORMADA VIDA NUEVA';

export default function Home() {
  const [sections, setSections] = useState([]);
  const [hymns, setHymns] = useState([]);
  const [query, setQuery] = useState('');
  const [activeSection, setActiveSection] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchSections(), fetchHymns()])
      .then(([s, h]) => {
        setSections(s);
        setHymns(h);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let list = hymns;
    if (activeSection) list = list.filter((h) => h.section === activeSection);
    const q = query.trim().toLowerCase();
    if (q) {
      const norm = (s) => s.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase();
      const nq = norm(q);
      list = list.filter(
        (h) => norm(h.title).includes(nq) || norm(h.id).includes(nq)
      );
    }
    return list;
  }, [hymns, activeSection, query]);

  return (
    <div className="min-h-screen pb-24" data-testid="home-page">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#FAFAFA]/85 backdrop-blur-md border-b border-[#E5E5E5]">
        <div className="max-w-5xl mx-auto px-5 pt-6 pb-4">
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="text-[10px] tracking-[0.25em] uppercase text-neutral-500 font-medium">
                Himnario · 2026
              </p>
              <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#1A1A1A] leading-tight mt-1">
                {CHURCH_NAME}
              </h1>
            </div>
            <BookOpen className="hidden sm:block h-8 w-8 text-neutral-400" strokeWidth={1.5} />
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por título o índice (ej: A3, GLORIA)..."
              data-testid="search-input"
              className="w-full h-14 pl-12 pr-12 text-base rounded-2xl border border-[#E5E5E5] bg-white focus:outline-none focus:ring-2 focus:ring-black focus:border-black shadow-sm transition-all"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                data-testid="clear-search-button"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-neutral-100"
              >
                <X className="h-4 w-4 text-neutral-500" />
              </button>
            )}
          </div>

          {/* Section chips */}
          <div className="flex gap-2 overflow-x-auto mt-4 -mx-1 px-1 pb-1 scroll-soft">
            <button
              onClick={() => setActiveSection(null)}
              data-testid="section-chip-all"
              className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                activeSection === null
                  ? 'bg-black text-white border border-black'
                  : 'bg-white text-neutral-700 border border-[#E5E5E5] hover:border-neutral-400'
              }`}
            >
              Todos
            </button>
            {sections.map((s) => (
              <button
                key={s.letter}
                onClick={() => setActiveSection(s.letter)}
                data-testid={`section-chip-${s.letter}`}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                  activeSection === s.letter
                    ? 'bg-black text-white border border-black'
                    : 'bg-white text-neutral-700 border border-[#E5E5E5] hover:border-neutral-400'
                }`}
              >
                <span className="font-serif-display italic mr-1.5 font-semibold">{s.letter}.</span>
                {s.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Active section banner */}
      {activeSection && !query && (
        <div className="max-w-5xl mx-auto px-5 mt-8" data-testid="section-banner">
          <p className="text-[10px] tracking-[0.25em] uppercase text-neutral-500">Sección</p>
          <h2 className="font-serif-display text-2xl sm:text-3xl font-semibold mt-1">
            <span className="italic">{activeSection}.</span>{' '}
            {sections.find((s) => s.letter === activeSection)?.name}
          </h2>
        </div>
      )}

      {/* Hymn list */}
      <main className="max-w-5xl mx-auto px-5 mt-6">
        {loading && (
          <p className="text-center text-neutral-500 py-10">Cargando himnario...</p>
        )}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-16" data-testid="empty-state">
            <p className="text-neutral-500">No se encontraron himnos para "{query}"</p>
          </div>
        )}
        {!loading && (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filtered.map((h) => (
              <li key={h.id}>
                <Link
                  to={`/himno/${h.id}`}
                  data-testid={`hymn-list-item-${h.id}`}
                  className="group flex items-center gap-4 p-4 rounded-2xl bg-white border border-[#E5E5E5] hover:border-black hover:shadow-sm active:scale-[0.99] transition-all"
                >
                  <div className="flex-shrink-0 w-14 h-14 flex items-center justify-center rounded-xl bg-[#F5F5F5] group-hover:bg-black group-hover:text-white transition-colors">
                    <div className="text-center">
                      <div className="text-[10px] font-serif-display italic font-semibold leading-none">
                        {h.section}
                      </div>
                      <div className="text-lg font-bold leading-none mt-0.5">{h.number}</div>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[15px] leading-snug text-[#1A1A1A] truncate">
                      {h.title}
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                      {h.section_name}
                      {h.has_chorus && <span className="ml-2 text-neutral-400">· con coro</span>}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-neutral-400 group-hover:text-black flex-shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-5 mt-12 text-center">
        <p className="text-[10px] tracking-[0.25em] uppercase text-neutral-400">
          {CHURCH_NAME}
        </p>
      </footer>
    </div>
  );
}
