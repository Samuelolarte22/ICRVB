import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { fetchCourse } from '../lib/api';
import { ChevronLeft, PlayCircle, BookOpen } from 'lucide-react';

export default function CourseDetail() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    fetchCourse(id)
      .then(setCourse)
      .catch((e) => setErr(e?.response?.data?.detail || 'No tienes acceso a este curso'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-5 py-12" data-testid="course-detail">
        <Link to="/cursos" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Mis cursos
        </Link>
        {loading && <p style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
        {err && (
          <div className="rounded-2xl border p-8 text-center" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
            <p className="text-red-600">{err}</p>
          </div>
        )}
        {course && (
          <>
            <h1 className="font-serif-display text-3xl sm:text-5xl font-bold mb-4" data-testid="course-title">{course.title}</h1>
            <p className="text-base mb-10" style={{ color: 'var(--c-text-muted)' }}>{course.description}</p>
            <h2 className="text-xs uppercase tracking-[0.25em] font-semibold mb-4" style={{ color: 'var(--c-primary)' }}>Lecciones</h2>
            <ol className="space-y-3">
              {course.lessons.map((l, i) => (
                <li key={i} className="p-5 rounded-2xl bg-white border" style={{ borderColor: 'var(--c-border)' }} data-testid={`lesson-${i}`}>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ background: 'var(--c-primary)' }}>{i + 1}</span>
                    <h3 className="font-serif-display text-lg font-semibold flex-1">{l.title}</h3>
                  </div>
                  {l.content && <p className="text-sm whitespace-pre-line mb-2 ml-11" style={{ color: 'var(--c-text)' }}>{l.content}</p>}
                  {l.video_url && (
                    <a href={l.video_url} target="_blank" rel="noreferrer" className="ml-11 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: 'var(--c-primary)' }}>
                      <PlayCircle className="h-4 w-4" /> Ver video
                    </a>
                  )}
                </li>
              ))}
              {course.lessons.length === 0 && (
                <li className="rounded-2xl border p-8 text-center" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }}>
                  <BookOpen className="h-8 w-8 mx-auto mb-2" style={{ color: 'var(--c-text-muted)' }} />
                  <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>Aún sin lecciones.</p>
                </li>
              )}
            </ol>
          </>
        )}
      </div>
    </Layout>
  );
}
