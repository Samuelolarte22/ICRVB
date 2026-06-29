import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { fetchCourses } from '../lib/api';
import { useAuth } from '../lib/auth';
import { GraduationCap, Lock, ChevronRight } from 'lucide-react';

export default function Courses() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    fetchCourses().then(setCourses).catch((e) => setErr(e?.response?.data?.detail || 'Error')).finally(() => setLoading(false));
  }, [user]);

  const goLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/cursos';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-5 py-12" data-testid="courses-page">
        <p className="text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-primary)' }}>Formación</p>
        <h1 className="font-serif-display text-4xl font-bold mb-2">Cursos</h1>
        <p className="text-sm mb-10" style={{ color: 'var(--c-text-muted)' }}>
          Los cursos son por invitación. Si recibiste una invitación, ingresa con tu cuenta de Google para verlos.
        </p>

        {!user && (
          <div className="rounded-2xl border p-8 text-center" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }} data-testid="courses-login-prompt">
            <Lock className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-primary)' }} />
            <p className="mb-4">Necesitas iniciar sesión para ver los cursos que se te han asignado.</p>
            <button onClick={goLogin} className="px-5 py-3 rounded-full text-sm font-semibold text-white" style={{ background: 'var(--c-primary)' }}>
              Iniciar sesión con Google
            </button>
          </div>
        )}

        {user && loading && <p style={{ color: 'var(--c-text-muted)' }}>Cargando...</p>}
        {user && !loading && err && <p className="text-red-600">{err}</p>}
        {user && !loading && !err && courses.length === 0 && (
          <div className="text-center py-20 rounded-2xl border" style={{ borderColor: 'var(--c-border)', background: 'var(--c-surface)' }} data-testid="courses-empty">
            <GraduationCap className="h-10 w-10 mx-auto mb-3" style={{ color: 'var(--c-text-muted)' }} />
            <p style={{ color: 'var(--c-text-muted)' }}>
              No tienes cursos asignados aún. Pide a un administrador que te invite.
            </p>
          </div>
        )}
        <ul className="space-y-4">
          {courses.map((c) => (
            <li key={c.course_id}>
              <Link to={`/cursos/${c.course_id}`} data-testid={`course-${c.course_id}`} className="group block p-6 rounded-2xl bg-white border hover:shadow-sm transition" style={{ borderColor: 'var(--c-border)' }}>
                <h2 className="font-serif-display text-xl sm:text-2xl font-semibold mb-2">{c.title}</h2>
                {c.description && <p className="text-sm mb-3" style={{ color: 'var(--c-text-muted)' }}>{c.description.substring(0, 200)}</p>}
                <span className="text-xs inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--c-primary)' }}>
                  {c.lessons_count} lección{c.lessons_count !== 1 ? 'es' : ''} · Abrir <ChevronRight className="h-3 w-3" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
