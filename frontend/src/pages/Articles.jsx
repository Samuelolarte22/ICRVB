import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { fetchArticles } from '../lib/api';
import { ScrollText, ChevronRight } from 'lucide-react';

export default function Articles() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { fetchArticles().then(setArticles).finally(() => setLoading(false)); }, []);

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-5 py-12" data-testid="articles-page">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-primary)' }}>Lecturas</p>
        <h1 className="font-serif-display text-4xl font-bold mb-10">Artículos</h1>
        {loading && <p style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
        {!loading && articles.length === 0 && (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }} data-testid="articles-empty">
            <ScrollText className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-text-muted)' }} />
            <p style={{ color: 'var(--c-text-muted)' }}>Aún no hay artículos publicados.</p>
          </div>
        )}
        <ul className="space-y-4">
          {articles.map((a) => (
            <li key={a.article_id}>
              <Link to={`/articulos/${a.slug}`} data-testid={`article-${a.slug}`} className="group block p-6 rounded-2xl bg-white border hover:shadow-sm transition" style={{ borderColor: 'var(--c-border)' }}>
                <h2 className="font-serif-display text-xl sm:text-2xl font-semibold mb-2 group-hover:text-current">{a.title}</h2>
                {a.summary && <p className="text-sm mb-3" style={{ color: 'var(--c-text-muted)' }}>{a.summary}</p>}
                <span className="text-xs inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--c-primary)' }}>
                  Leer artículo <ChevronRight className="h-3 w-3" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
