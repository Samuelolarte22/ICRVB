import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import Layout from '../../components/Layout';
import { ScrollText, Palette, BookOpen, GraduationCap, FileText, Users, ChevronRight, ShieldCheck, Library, Receipt } from 'lucide-react';
import { useEffect } from 'react';

const CARDS = [
  { to: '/dashboard/contenido', icon: FileText, title: 'Contenido del sitio', desc: 'Editar Quiénes somos y En qué creemos' },
  { to: '/dashboard/colores', icon: Palette, title: 'Paleta de colores', desc: 'Personalizar colores del sitio' },
  { to: '/dashboard/articulos', icon: ScrollText, title: 'Artículos', desc: 'Crear y publicar artículos' },
  { to: '/dashboard/cursos', icon: GraduationCap, title: 'Cursos', desc: 'Gestionar cursos e invitaciones' },
  { to: '/dashboard/himnario', icon: BookOpen, title: 'Himnario', desc: 'Editar himnos' },
  { to: '/dashboard/biblioteca', icon: Library, title: 'Biblioteca', desc: 'Libros en venta y categorías' },
  { to: '/dashboard/pedidos', icon: Receipt, title: 'Pedidos', desc: 'Pedidos recibidos de la librería' },
  { to: '/dashboard/admins', icon: Users, title: 'Administradores', desc: 'Invitar y gestionar admins' },
];

export default function Dashboard() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) {
      navigate('/', { replace: true });
    }
  }, [user, loading, navigate]);

  if (loading || !user) return <Layout><div className="p-20 text-center" style={{ color: 'var(--c-text-muted)' }}>Cargando...</div></Layout>;

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-5 py-12" data-testid="dashboard">
        <div className="flex items-center gap-3 mb-2">
          <ShieldCheck className="h-5 w-5" style={{ color: 'var(--c-primary)' }} />
          <p className="text-[10px] tracking-[0.3em] uppercase font-semibold" style={{ color: 'var(--c-primary)' }}>Panel administrativo</p>
        </div>
        <h1 className="font-serif-display text-4xl font-bold mb-2">Hola, {user.name.split(' ')[0]}</h1>
        <p className="text-sm mb-10" style={{ color: 'var(--c-text-muted)' }}>Gestiona el contenido público de la iglesia desde aquí.</p>

        <div className="grid sm:grid-cols-2 gap-4">
          {CARDS.map((c) => (
            <Link key={c.to} to={c.to} className="group p-6 rounded-2xl border bg-white hover:shadow-sm transition" style={{ borderColor: 'var(--c-border)' }} data-testid={`admin-card-${c.title.toLowerCase().replace(/\s/g, '-')}`}>
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white flex-shrink-0" style={{ background: 'var(--c-primary)' }}>
                  <c.icon className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="font-serif-display text-lg font-semibold mb-1">{c.title}</h3>
                  <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>{c.desc}</p>
                </div>
                <ChevronRight className="h-4 w-4 mt-1 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  );
}
