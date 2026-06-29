import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import Layout from '../components/Layout';
import { MapPin, Clock, BookOpen, ScrollText, GraduationCap, Tv, ChevronRight, Library } from 'lucide-react';

function formatBody(text) {
  if (!text) return null;
  return text.split('\n').map((line, i) => {
    if (!line.trim()) return <br key={i} />;
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className="mb-4 leading-relaxed">
        {parts.map((p, j) =>
          p.startsWith('**') && p.endsWith('**') ? <strong key={j}>{p.slice(2, -2)}</strong> : p
        )}
      </p>
    );
  });
}

export default function Landing() {
  const { site } = useAuth();
  const content = site?.content || {};

  return (
    <Layout>
      {/* Hero */}
      <section className="relative overflow-hidden" style={{ background: 'var(--c-surface)' }}>
        <div className="max-w-6xl mx-auto px-5 py-20 sm:py-28 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-xs tracking-[0.3em] uppercase font-semibold mb-4" style={{ color: 'var(--c-primary)' }} data-testid="hero-eyebrow">
              Sola Scriptura · Sola Gratia · Soli Deo Gloria
            </p>
            <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05] tracking-tight" data-testid="hero-title">
              Iglesia Bautista Reformada <span style={{ color: 'var(--c-primary)' }}>Vida Nueva</span>
            </h1>
            <p className="text-base sm:text-lg mt-6 max-w-xl" style={{ color: 'var(--c-text-muted)' }}>
              Una comunidad que confiesa el evangelio histórico de la gracia, sostenida por la
              Palabra de Dios y la Confesión Bautista de 1689.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link to="/himnario" data-testid="cta-himnario" className="px-5 py-3 rounded-full text-sm font-semibold text-white hover:opacity-90 transition" style={{ background: 'var(--c-primary)' }}>
                Abrir himnario
              </Link>
              <a href="#ubicacion" className="px-5 py-3 rounded-full text-sm font-semibold border hover:bg-black/5 transition" style={{ borderColor: 'var(--c-border)' }}>
                Cómo llegar
              </a>
            </div>
            <div className="flex items-center gap-5 mt-10 text-sm" style={{ color: 'var(--c-text-muted)' }}>
              <span className="flex items-center gap-2"><Clock className="h-4 w-4" />{content.service_times || 'Domingos · 10:00 AM'}</span>
              <span className="hidden sm:flex items-center gap-2"><MapPin className="h-4 w-4" />{content.address || 'Ver ubicación'}</span>
            </div>
          </div>
          <div className="flex items-center justify-center">
            <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-full flex items-center justify-center shadow-2xl" style={{ background: 'var(--c-primary)' }}>
              <img src="/logo.jpg" alt="IBR Vida Nueva" className="w-56 h-56 sm:w-72 sm:h-72 rounded-full border-4 border-white object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* About */}
      <section className="max-w-4xl mx-auto px-5 py-16 sm:py-24" data-testid="about-section">
        <p className="text-xs tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: 'var(--c-primary)' }}>
          La iglesia
        </p>
        <h2 className="font-serif-display text-3xl sm:text-4xl font-bold mb-6">{content.about_title || 'Quiénes somos'}</h2>
        <div className="prose-church text-base sm:text-lg" style={{ color: 'var(--c-text)' }}>
          {formatBody(content.about_body)}
        </div>
      </section>

      {/* Beliefs */}
      <section className="py-16 sm:py-24" style={{ background: 'var(--c-surface)' }} data-testid="beliefs-section">
        <div className="max-w-4xl mx-auto px-5">
          <p className="text-xs tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: 'var(--c-primary)' }}>
            Doctrina
          </p>
          <h2 className="font-serif-display text-3xl sm:text-4xl font-bold mb-6">{content.beliefs_title || 'En qué creemos'}</h2>
          <div className="prose-church text-base sm:text-lg" style={{ color: 'var(--c-text)' }}>
            {formatBody(content.beliefs_body)}
          </div>
        </div>
      </section>

      {/* Quick links */}
      <section className="max-w-6xl mx-auto px-5 py-16 grid sm:grid-cols-2 lg:grid-cols-5 gap-4" data-testid="quick-links">
        {[
          { to: '/himnario', icon: BookOpen, title: 'Himnario', desc: '245 himnos con modo presentación' },
          { to: '/biblioteca', icon: Library, title: 'Biblioteca', desc: 'Libros reformados en venta' },
          { to: '/articulos', icon: ScrollText, title: 'Artículos', desc: 'Lecturas y meditaciones' },
          { to: '/cursos', icon: GraduationCap, title: 'Cursos', desc: 'Acceso por invitación' },
          { to: '/sermones', icon: Tv, title: 'Sermones', desc: 'Predicaciones del domingo' },
        ].map((card) => (
          <Link key={card.to} to={card.to} className="group p-6 rounded-2xl border hover:border-current transition-all bg-white" style={{ borderColor: 'var(--c-border)' }} data-testid={`quick-link-${card.title.toLowerCase()}`}>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 text-white" style={{ background: 'var(--c-primary)' }}>
              <card.icon className="h-5 w-5" />
            </div>
            <h3 className="font-serif-display text-xl font-semibold mb-1">{card.title}</h3>
            <p className="text-sm mb-3" style={{ color: 'var(--c-text-muted)' }}>{card.desc}</p>
            <span className="text-xs font-semibold inline-flex items-center gap-1 group-hover:gap-2 transition-all" style={{ color: 'var(--c-primary)' }}>
              Abrir <ChevronRight className="h-3 w-3" />
            </span>
          </Link>
        ))}
      </section>

      {/* Location */}
      <section id="ubicacion" className="py-16 sm:py-24" data-testid="location-section">
        <div className="max-w-6xl mx-auto px-5 grid md:grid-cols-2 gap-10 items-start">
          <div>
            <p className="text-xs tracking-[0.3em] uppercase font-semibold mb-3" style={{ color: 'var(--c-primary)' }}>
              Ubicación
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-bold mb-6">Visítanos</h2>
            <div className="space-y-4 text-base" style={{ color: 'var(--c-text)' }}>
              <p className="flex items-start gap-3">
                <MapPin className="h-5 w-5 flex-shrink-0 mt-0.5" style={{ color: 'var(--c-primary)' }} />
                <span>{content.address || 'Av. Principal, Ciudad'}</span>
              </p>
              <p className="flex items-start gap-3">
                <Clock className="h-5 w-5 flex-shrink-0 mt-0.5" style={{ color: 'var(--c-primary)' }} />
                <span>{content.service_times || 'Domingos · 10:00 AM'}</span>
              </p>
              {content.email_contact && (
                <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>
                  Contacto: {content.email_contact}
                </p>
              )}
              {content.phone && (
                <p className="text-sm" style={{ color: 'var(--c-text-muted)' }}>
                  Tel: {content.phone}
                </p>
              )}
            </div>
            <a
              href={content.maps_url || 'https://maps.app.goo.gl/SYwWV9fucnvwj6iD8'}
              target="_blank"
              rel="noreferrer"
              data-testid="open-in-maps"
              className="inline-flex mt-6 items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold text-white"
              style={{ background: 'var(--c-primary)' }}
            >
              Ver en Google Maps
            </a>
          </div>
          <div className="rounded-2xl overflow-hidden border shadow-sm" style={{ borderColor: 'var(--c-border)' }}>
            <iframe
              title="Ubicación de la iglesia"
              data-testid="maps-iframe"
              src="https://maps.google.com/maps?q=Iglesia+Bautista+Reformada+Vida+Nueva&z=15&output=embed"
              className="w-full h-[360px] sm:h-[420px] border-0"
              loading="lazy"
            />
          </div>
        </div>
      </section>
    </Layout>
  );
}
