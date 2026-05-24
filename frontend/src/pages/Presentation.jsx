import { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  X,
  ScrollText,
  Presentation as PresIcon,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import { fetchHymn } from '../lib/api';
import { buildFlow } from '../lib/flow';

const CHURCH_NAME = 'IGLESIA BAUTISTA REFORMADA VIDA NUEVA';

const ZOOM_KEY = 'himnario.presentation.zoom';
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 2.0;
const ZOOM_STEP = 0.1;

// Free church-interior image (warm wooden pews + cross) - used as cover background
const COVER_BG =
  'https://images.unsplash.com/photo-1438032005730-c779502df39b?auto=format&fit=crop&w=2400&q=80';

export default function Presentation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [hymn, setHymn] = useState(null);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0); // 0 = cover; 1..flow.length = blocks
  const [mode, setMode] = useState('slides'); // 'slides' | 'scroll'
  const [zoom, setZoom] = useState(() => {
    const stored = parseFloat(localStorage.getItem(ZOOM_KEY) || '1');
    return Number.isFinite(stored) && stored >= ZOOM_MIN && stored <= ZOOM_MAX ? stored : 1;
  });

  useEffect(() => {
    localStorage.setItem(ZOOM_KEY, String(zoom));
  }, [zoom]);

  const zoomIn = useCallback(
    () => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 10) / 10)),
    [],
  );
  const zoomOut = useCallback(
    () => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 10) / 10)),
    [],
  );
  const zoomReset = useCallback(() => setZoom(1), []);

  useEffect(() => {
    document.body.classList.add('presenting');
    return () => document.body.classList.remove('presenting');
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchHymn(id)
      .then(setHymn)
      .finally(() => setLoading(false));
  }, [id]);

  const flow = useMemo(() => (hymn ? buildFlow(hymn.blocks) : []), [hymn]);
  const total = flow.length + 1; // +1 for cover

  const next = useCallback(() => {
    setIndex((i) => Math.min(i + 1, total - 1));
  }, [total]);

  const prev = useCallback(() => {
    setIndex((i) => Math.max(i - 1, 0));
  }, []);

  const exit = useCallback(() => navigate(`/himno/${id}`), [navigate, id]);

  useEffect(() => {
    const onKey = (e) => {
      if (mode !== 'slides') {
        // Even in scroll mode, allow zoom shortcuts
        if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomIn(); return; }
        if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomOut(); return; }
        if (e.key === '0') { e.preventDefault(); zoomReset(); return; }
        return;
      }
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        prev();
      } else if (e.key === 'Escape') {
        exit();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        zoomReset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, exit, mode, zoomIn, zoomOut, zoomReset]);

  if (loading || !hymn) {
    return (
      <div className="fixed inset-0 bg-white flex items-center justify-center">
        <p className="text-neutral-400">Cargando presentación...</p>
      </div>
    );
  }

  // SCROLL MODE - whole hymn flows vertically
  if (mode === 'scroll') {
    return (
      <div
        className="fixed inset-0 bg-white overflow-y-auto"
        data-testid="presentation-scroll"
      >
        <CoverSlide hymn={hymn} compact />
        <div className="max-w-[1400px] mx-auto px-[6vw] py-[6vh] space-y-[8vh]">
          {flow.map((b, i) => (
            <BlockView key={i} block={b} zoom={zoom} />
          ))}
          <p className="text-center text-sm tracking-[0.3em] uppercase text-neutral-400 pt-8">
            {CHURCH_NAME}
          </p>
        </div>
        <Controls
          mode={mode}
          setMode={setMode}
          exit={exit}
          onPrev={prev}
          onNext={next}
          index={index}
          total={total}
          zoom={zoom}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onZoomReset={zoomReset}
          hideNav
        />
      </div>
    );
  }

  // SLIDES MODE
  const isCover = index === 0;
  const currentBlock = !isCover ? flow[index - 1] : null;

  return (
    <div className="fixed inset-0 bg-white" data-testid="presentation-slides">
      {isCover ? (
        <CoverSlide hymn={hymn} />
      ) : (
        <ContentSlide hymn={hymn} block={currentBlock} index={index} total={total} zoom={zoom} />
      )}

      {/* Invisible tap zones for tablet/phone */}
      <button
        onClick={prev}
        data-testid="tap-zone-prev"
        aria-label="Anterior"
        className="absolute left-0 top-0 w-1/3 h-full z-30 focus:outline-none"
      />
      <button
        onClick={next}
        data-testid="tap-zone-next"
        aria-label="Siguiente"
        className="absolute right-0 top-0 w-1/3 h-full z-30 focus:outline-none"
      />

      <Controls
        mode={mode}
        setMode={setMode}
        exit={exit}
        onPrev={prev}
        onNext={next}
        index={index}
        total={total}
        zoom={zoom}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onZoomReset={zoomReset}
      />
    </div>
  );
}

/* ---------- Cover slide (matches Canva: church bg + dark diagonal panel) ---------- */
function CoverSlide({ hymn, compact = false }) {
  return (
    <div
      className={`relative w-full ${compact ? 'h-[60vh]' : 'h-full'} overflow-hidden bg-[#1B1410]`}
      data-testid="cover-slide"
    >
      <img
        src={COVER_BG}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-95"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#1B1410]/30 via-[#1B1410]/0 to-[#1B1410]/0" />

      {/* Dark angled panel on the right (Canva-style) */}
      <div
        className="absolute right-0 top-0 h-full w-full md:w-[68%] cover-panel
                   flex flex-col justify-center items-start
                   pl-[8vw] md:pl-[14vw] pr-[6vw] md:pr-[8vw] py-[8vh]"
        style={{ backgroundColor: 'rgba(27, 20, 16, 0.94)' }}
      >
        <p className="font-serif-display text-white/85 italic text-[3.5vw] md:text-[2vw] leading-tight mb-[2vh]">
          {hymn.section}. {hymn.section_name}
        </p>
        <div className="flex items-baseline gap-[1.5vw] mb-[1vh]">
          <span className="font-serif-display italic text-white/70 text-[5vw] md:text-[3vw] font-medium">
            {hymn.id}
          </span>
        </div>
        <h1
          className="font-serif-display font-bold text-white text-[8vw] md:text-[6.5vw] leading-[1.02] tracking-tight uppercase"
          data-testid="cover-title"
        >
          {hymn.title}
        </h1>
        <div className="mt-[5vh] h-px w-[12vw] bg-white/40" />
        <p className="font-ui mt-[2vh] text-white/80 text-[2.4vw] md:text-[1.2vw] tracking-[0.25em] uppercase font-medium">
          {CHURCH_NAME}
        </p>
      </div>
    </div>
  );
}

/* ---------- Content slide (white bg + GIANT centered text) ---------- */
function ContentSlide({ hymn, block, index, total, zoom = 1 }) {
  const isChorus = block.type === 'chorus';
  const baseLabel = isChorus ? block.label.toUpperCase() : `ESTROFA ${block.label}`;
  const label =
    block.partsTotal > 1 ? `${baseLabel} · ${block.part}/${block.partsTotal}` : baseLabel;
  // Responsive base lyrics size: 7vw on mobile, 5.5vw on >=md. Multiplied by zoom.
  const lyricsStyle = {
    fontSize: `clamp(${1.5 * zoom}rem, ${7 * zoom}vw, ${10 * zoom}rem)`,
  };

  return (
    <div
      className="relative w-full h-full bg-white flex flex-col"
      data-testid="presentation-slide-content"
    >
      {/* Top header (hymn id + title) */}
      <div className="flex-shrink-0 px-[5vw] pt-[3vh] pb-[1vh] border-b border-neutral-200">
        <p className="font-ui text-[1.6vw] md:text-[1vw] tracking-[0.25em] uppercase font-semibold text-neutral-700 truncate pr-[14vw] md:pr-[10vw]">
          {hymn.id}. {hymn.title}
        </p>
      </div>

      {/* Centered text (the lyrics) */}
      <div className="flex-1 flex flex-col items-center justify-center px-[5vw] text-center overflow-hidden">
        <p
          className={`font-serif-display font-semibold text-black leading-[1.15] whitespace-pre-line ${
            isChorus ? 'italic' : ''
          }`}
          style={lyricsStyle}
          data-testid="slide-lyrics"
        >
          {block.lines.join('\n')}
        </p>
      </div>

      {/* Bottom: stanza/chorus label + church name */}
      <div className="flex-shrink-0 px-[5vw] pb-[2.5vh] pt-[1vh] flex items-end justify-between gap-4 border-t border-neutral-200">
        <p
          className={`font-ui text-[2.2vw] md:text-[1.3vw] tracking-[0.3em] uppercase font-bold flex-shrink-0 ${
            isChorus ? 'text-black' : 'text-neutral-600'
          }`}
          data-testid="slide-label"
        >
          {label}
        </p>
        <p className="font-ui text-[1.2vw] md:text-[0.75vw] tracking-[0.25em] uppercase text-neutral-400 text-right truncate">
          {CHURCH_NAME}
        </p>
      </div>
    </div>
  );
}

/* ---------- Block view for scroll mode ---------- */
function BlockView({ block, zoom = 1 }) {
  const isChorus = block.type === 'chorus';
  const label = isChorus ? block.label.toUpperCase() : `ESTROFA ${block.label}`;
  const lyricsStyle = {
    fontSize: `clamp(${1.25 * zoom}rem, ${5 * zoom}vw, ${7 * zoom}rem)`,
  };
  return (
    <div className="text-center">
      <p
        className={`font-ui text-[2vw] md:text-[1.2vw] tracking-[0.3em] uppercase font-bold mb-[3vh] ${
          isChorus ? 'text-black' : 'text-neutral-500'
        }`}
      >
        {label}
      </p>
      <p
        className={`font-serif-display font-semibold text-black leading-[1.18] whitespace-pre-line ${
          isChorus ? 'italic' : ''
        }`}
        style={lyricsStyle}
      >
        {block.lines.join('\n')}
      </p>
    </div>
  );
}

/* ---------- Floating controls ---------- */
function Controls({
  mode,
  setMode,
  exit,
  onPrev,
  onNext,
  index,
  total,
  hideNav,
  zoom = 1,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}) {
  const zoomPct = Math.round(zoom * 100);
  return (
    <>
      {/* Top-right small badge with controls toggle visible always but discreet */}
      <div className="absolute top-4 right-4 z-50 flex gap-2">
        <div
          className="flex items-center bg-black/70 backdrop-blur-sm rounded-full overflow-hidden"
          data-testid="zoom-controls"
        >
          <button
            onClick={onZoomOut}
            data-testid="zoom-out-button"
            disabled={zoom <= ZOOM_MIN + 0.001}
            title="Reducir letra"
            className="p-2 text-white hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onZoomReset}
            data-testid="zoom-reset-button"
            title="Tamaño normal"
            className="px-2 py-2 text-white text-xs font-semibold tabular-nums hover:bg-white/15 min-w-[3rem]"
          >
            {zoomPct}%
          </button>
          <button
            onClick={onZoomIn}
            data-testid="zoom-in-button"
            disabled={zoom >= ZOOM_MAX - 0.001}
            title="Aumentar letra"
            className="p-2 text-white hover:bg-white/15 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
        <button
          onClick={() => setMode(mode === 'slides' ? 'scroll' : 'slides')}
          data-testid="toggle-presentation-mode"
          className="flex items-center gap-2 px-3 py-2 bg-black/70 hover:bg-black text-white rounded-full text-xs font-medium backdrop-blur-sm transition-all"
          title="Cambiar modo"
        >
          {mode === 'slides' ? <ScrollText className="h-3.5 w-3.5" /> : <PresIcon className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">
            {mode === 'slides' ? 'Pergamino' : 'Diapositivas'}
          </span>
        </button>
        <button
          onClick={exit}
          data-testid="exit-presentation-button"
          className="flex items-center gap-2 px-3 py-2 bg-black/70 hover:bg-black text-white rounded-full text-xs font-medium backdrop-blur-sm transition-all"
          title="Salir (Esc)"
        >
          <X className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>

      {/* Bottom controls (only in slides mode) */}
      {!hideNav && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2 bg-black/70 backdrop-blur-md rounded-full opacity-30 hover:opacity-100 transition-opacity duration-300">
      <button
        onClick={onPrev}
        data-testid="prev-button"
        className="p-2 rounded-full hover:bg-white/15 text-white"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <span className="text-white text-sm font-medium tabular-nums min-w-[60px] text-center" data-testid="pagination">
        {index + 1} / {total}
      </span>
          <button
            onClick={onNext}
            data-testid="next-button"
            className="p-2 rounded-full hover:bg-white/15 text-white"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </>
  );
}
