import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { fetchArticle } from '../lib/api';
import { ChevronLeft } from 'lucide-react';

function renderBody(text) {
  return text.split('\n').map((line, i) => line.trim() ? <p key={i} className="mb-4 leading-relaxed">{line}</p> : <br key={i} />);
}

export default function ArticleDetail() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    fetchArticle(slug).then(setArticle).catch(() => setErr('Artículo no encontrado')).finally(() => setLoading(false));
  }, [slug]);

  return (
    <Layout>
      <article className="max-w-3xl mx-auto px-5 py-12" data-testid="article-detail">
        <Link to="/articulos" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Artículos
        </Link>
        {loading && <p style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
        {err && <p className="text-red-600">{err}</p>}
        {article && (
          <>
            <h1 className="font-serif-display text-3xl sm:text-5xl font-bold leading-tight mb-4" data-testid="article-title">{article.title}</h1>
            <p className="text-xs uppercase tracking-[0.25em] mb-8" style={{ color: 'var(--c-text-muted)' }}>
              Por {article.author_name} · {new Date(article.created_at).toLocaleDateString('es')}
            </p>
            {article.summary && <p className="text-lg italic mb-8" style={{ color: 'var(--c-text-muted)' }}>{article.summary}</p>}
            <div className="text-base sm:text-lg" style={{ color: 'var(--c-text)' }}>{renderBody(article.body)}</div>
          </>
        )}
      </article>
    </Layout>
  );
}
