import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { fetchSections, fetchHymns } from '../../lib/api';
import { ChevronLeft, Search, Pencil, ChevronRight } from 'lucide-react';

export default function AdminHymnal() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [hymns, setHymns] = useState([]);
  const [sections, setSections] = useState([]);
  const [query, setQuery] = useState('');
  const [activeSection, setActiveSection] = useState(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    Promise.all([fetchSections(), fetchHymns()]).then(([s, h]) => { setSections(s); setHymns(h); });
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
      <div className="max-w-5xl mx-auto px-5 py-10" data-testid="admin-hymnal">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Panel
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-2">Editar himnario</h1>
        <p className="text-sm mb-8" style={{ color: 'var(--c-text-muted)' }}>Selecciona un himno para editarlo. Los cambios se respaldan automáticamente.</p>

        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5" style={{ color: 'var(--c-text-muted)' }} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar..." className="w-full h-12 pl-12 pr-4 rounded-2xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
        </div>
        <div className="flex gap-2 overflow-x-auto mb-6 pb-1 scroll-soft">
          <button onClick={() => setActiveSection(null)} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${activeSection === null ? 'text-white' : 'bg-white border'}`} style={activeSection === null ? { background: 'var(--c-primary)' } : { borderColor: 'var(--c-border)' }}>
            Todos
          </button>
          {sections.map((s) => (
            <button key={s.letter} onClick={() => setActiveSection(s.letter)} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${activeSection === s.letter ? 'text-white' : 'bg-white border'}`} style={activeSection === s.letter ? { background: 'var(--c-primary)' } : { borderColor: 'var(--c-border)' }}>
              {s.letter}
            </button>
          ))}
        </div>

        <ul className="grid sm:grid-cols-2 gap-2">
          {filtered.map((h) => (
            <li key={h.id}>
              <Link to={`/dashboard/himnario/${h.id}`} className="flex items-center gap-3 p-3 rounded-xl bg-white border hover:shadow-sm" style={{ borderColor: 'var(--c-border)' }} data-testid={`admin-hymn-${h.id}`}>
                <span className="w-10 h-10 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ background: 'var(--c-primary)' }}>{h.id}</span>
                <span className="flex-1 text-sm font-medium truncate">{h.title}</span>
                <Pencil className="h-4 w-4" style={{ color: 'var(--c-text-muted)' }} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
