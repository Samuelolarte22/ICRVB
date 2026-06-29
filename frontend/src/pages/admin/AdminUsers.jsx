import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../lib/auth';
import { fetchAdminUsers, inviteAdmin, setUserRole } from '../../lib/api';
import { ChevronLeft, UserPlus, ShieldCheck, ShieldOff } from 'lucide-react';

export default function AdminUsers() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState({ users: [], pending_admin_invites: [] });
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) navigate('/', { replace: true });
  }, [user, loading, navigate]);

  const load = () => fetchAdminUsers().then(setData);
  useEffect(() => { load(); }, []);

  const invite = async () => {
    setMsg(null);
    try {
      const r = await inviteAdmin(email);
      setMsg(r.message || 'OK');
      setEmail('');
      load();
    } catch (e) {
      setMsg(e?.response?.data?.detail || 'Error');
    }
  };

  const toggleRole = async (u) => {
    const next = u.role === 'admin' ? 'user' : 'admin';
    await setUserRole(u.user_id, next);
    load();
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-5 py-10" data-testid="admin-users">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm mb-6" style={{ color: 'var(--c-text-muted)' }}>
          <ChevronLeft className="h-4 w-4" /> Panel
        </Link>
        <h1 className="font-serif-display text-3xl font-bold mb-2">Administradores</h1>
        <p className="text-sm mb-8" style={{ color: 'var(--c-text-muted)' }}>
          Invita correos para que tengan permisos de admin al iniciar sesión.
        </p>

        <div className="p-5 rounded-2xl border bg-white mb-8" style={{ borderColor: 'var(--c-border)' }}>
          <h2 className="font-serif-display text-lg font-semibold mb-3">Invitar nuevo admin</h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" data-testid="invite-email-input" className="flex-1 px-4 py-2.5 rounded-xl border bg-white" style={{ borderColor: 'var(--c-border)' }} />
            <button onClick={invite} disabled={!email.trim()} data-testid="invite-admin-button" className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ background: 'var(--c-primary)' }}>
              <UserPlus className="h-4 w-4" />Invitar
            </button>
          </div>
          {msg && <p className="text-sm mt-3" style={{ color: 'var(--c-primary)' }}>{msg}</p>}
        </div>

        {data.pending_admin_invites?.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xs uppercase tracking-[0.25em] font-semibold mb-3" style={{ color: 'var(--c-text-muted)' }}>Invitaciones pendientes</h2>
            <ul className="space-y-2">
              {data.pending_admin_invites.map((i) => (
                <li key={i.email} className="px-4 py-3 rounded-xl bg-white border text-sm" style={{ borderColor: 'var(--c-border)' }}>
                  {i.email} <span className="text-xs ml-2" style={{ color: 'var(--c-text-muted)' }}>· será admin al iniciar sesión</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <h2 className="text-xs uppercase tracking-[0.25em] font-semibold mb-3" style={{ color: 'var(--c-text-muted)' }}>Usuarios ({data.users.length})</h2>
        <ul className="space-y-2">
          {data.users.map((u) => (
            <li key={u.user_id} className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white border" style={{ borderColor: 'var(--c-border)' }} data-testid={`user-${u.user_id}`}>
              {u.picture && <img src={u.picture} alt="" className="w-8 h-8 rounded-full" />}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{u.name}</p>
                <p className="text-xs truncate" style={{ color: 'var(--c-text-muted)' }}>{u.email}</p>
              </div>
              <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${u.role === 'admin' ? 'text-white' : 'bg-black/5'}`} style={u.role === 'admin' ? { background: 'var(--c-primary)' } : {}}>
                {u.role}
              </span>
              {u.user_id !== user.user_id && (
                <button onClick={() => toggleRole(u)} data-testid={`toggle-role-${u.user_id}`} className="p-2 rounded-full hover:bg-black/5" title={u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}>
                  {u.role === 'admin' ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
