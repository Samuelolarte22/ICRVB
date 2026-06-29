import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { createCourse, updateCourse, fetchCourse } from '../../lib/api';
import { ChevronLeft, Save, Plus, Trash2, ArrowUp, ArrowDown, X } from 'lucide-react';

export default function AdminCourseEditor() {
  const { user, loading } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = !!id;
  const [form, setForm] = useState({ title: '', description: '', lessons: [], invited_emails: [] });
  const [invite, setInvite] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  useEffect(() => {
    if (editing) {
      fetchCourse(id).then((c) => setForm({
        title: c.title, description: c.description,
        lessons: c.lessons || [], invited_emails: c.invited_emails || []
      }));
    }
  }, [id, editing]);

  const updateLesson = (i, patch) => setForm((f) => ({ ...f, lessons: f.lessons.map((l, j) => j === i ? { ...l, ...patch } : l) }));
  const removeLesson = (i) => setForm((f) => ({ ...f, lessons: f.lessons.filter((_, j) => j !== i) }));
  const moveLesson = (i, delta) => setForm((f) => {
    const arr = [...f.lessons]; const j = i + delta;
    if (j < 0 || j >= arr.length) return f;
    [arr[i], arr[j]] = [arr[j], arr[i]]; return { ...f, lessons: arr };
  });
  const addLesson = () => setForm((f) => ({ ...f, lessons: [...f.lessons, { title: '', content: '', video_url: '' }] }));

  const addInvite = () => {
    const e = invite.trim().toLowerCase();
    if (!e || form.invited_emails.includes(e)) return;
    setForm((f) => ({ ...f, invited_emails: [...f.invited_emails, e] }));
    setInvite('');
  };
  const removeInvite = (e) => setForm((f) => ({ ...f, invited_emails: f.invited_emails.filter((x) => x !== e) }));

  const save = async () => {
    setSaving(true); setErr(null);
    try {
      if (editing) await updateCourse(id, form); else await createCourse(form);
      navigate('/dashboard/cursos');
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Error al guardar');
    } finally { setSaving(false); }
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-5 py-10" data-testid="course-editor">
        <Link to="/dashboard/cursos" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Cursos
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-8">{editing ? 'Editar curso' : 'Nuevo curso'}</h1>

        <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Título</label>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="course-title-input" className="w-full mb-5 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />

        <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold mb-2" style={{ color: 'var(--c-text-muted)' }}>Descripción</label>
        <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={4} data-testid="course-description-input" className="w-full mb-8 px-4 py-3 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />

        {/* Invitations */}
        <h2 className="font-serif-display text-lg font-semibold mb-3">Invitaciones</h2>
        <p className="text-xs mb-4" style={{ color: 'var(--c-text-muted)' }}>Solo los usuarios con estos correos podrán ver este curso al iniciar sesión.</p>
        <div className="flex gap-2 mb-3">
          <input type="email" value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="correo@ejemplo.com" data-testid="course-invite-input" className="flex-1 px-4 py-2.5 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addInvite())} />
          <button onClick={addInvite} data-testid="course-invite-add" className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white" style={{ background: 'var(--c-primary)' }}>Agregar</button>
        </div>
        <div className="flex flex-wrap gap-2 mb-8">
          {form.invited_emails.map((e) => (
            <span key={e} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white border" style={{ borderColor: 'var(--c-border)' }} data-testid={`invited-${e}`}>
              {e}
              <button onClick={() => removeInvite(e)} className="hover:text-red-500"><X className="h-3 w-3" /></button>
            </span>
          ))}
          {form.invited_emails.length === 0 && <p className="text-xs italic" style={{ color: 'var(--c-text-muted)' }}>Aún sin invitados</p>}
        </div>

        {/* Lessons */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-serif-display text-lg font-semibold">Lecciones</h2>
          <button onClick={addLesson} data-testid="add-lesson-button" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white" style={{ background: 'var(--c-primary)' }}>
            <Plus className="h-3.5 w-3.5" />Lección
          </button>
        </div>

        <div className="space-y-3 mb-8">
          {form.lessons.map((l, i) => (
            <div key={i} className="p-4 rounded-2xl border bg-white" style={{ borderColor: 'var(--c-border)' }} data-testid={`lesson-editor-${i}`}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center text-white" style={{ background: 'var(--c-primary)' }}>{i + 1}</span>
                <input value={l.title} onChange={(e) => updateLesson(i, { title: e.target.value })} placeholder="Título de la lección" className="flex-1 px-3 py-2 rounded-lg border bg-white text-sm" style={{ borderColor: 'var(--c-border)' }} />
                <button onClick={() => moveLesson(i, -1)} disabled={i === 0} className="p-1.5 rounded-md hover:bg-black/5 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button onClick={() => moveLesson(i, +1)} disabled={i === form.lessons.length - 1} className="p-1.5 rounded-md hover:bg-black/5 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                <button onClick={() => removeLesson(i)} className="p-1.5 rounded-md hover:bg-red-50 text-red-500"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              <textarea value={l.content} onChange={(e) => updateLesson(i, { content: e.target.value })} rows={4} placeholder="Contenido / notas" className="w-full mb-2 px-3 py-2 rounded-lg border bg-white text-sm" style={{ borderColor: 'var(--c-border)' }} />
              <input value={l.video_url || ''} onChange={(e) => updateLesson(i, { video_url: e.target.value })} placeholder="URL de video (opcional)" className="w-full px-3 py-2 rounded-lg border bg-white text-sm" style={{ borderColor: 'var(--c-border)' }} />
            </div>
          ))}
          {form.lessons.length === 0 && (
            <div className="text-center py-8 rounded-2xl border border-dashed" style={{ borderColor: 'var(--c-border)' }}>
              <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>Sin lecciones aún. Agrega la primera.</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button onClick={save} disabled={saving || !form.title.trim()} data-testid="save-course-button" className="px-5 py-3 rounded-full text-sm font-semibold text-white disabled:opacity-50" style={{ background: 'var(--c-primary)' }}>
            <Save className="inline h-4 w-4 mr-1.5" />{saving ? 'Guardando...' : 'Guardar curso'}
          </button>
          {err && <p className="text-sm text-red-600">{err}</p>}
        </div>
      </div>
    </Layout>
  );
}
