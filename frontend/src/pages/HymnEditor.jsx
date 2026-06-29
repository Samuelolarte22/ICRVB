import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Plus, Trash2, ArrowUp, ArrowDown, Save, X } from 'lucide-react';
import { fetchHymn, updateHymn } from '../lib/api';

const CHURCH_NAME = 'IGLESIA BAUTISTA REFORMADA VIDA NUEVA';

const CHORUS_LABEL_OPTIONS = [
  'Coro',
  'Coro #1',
  'Coro #2',
  'Coro #3',
  'Coro Final',
  'Segundo Coro',
  'Refrán',
  'Estribillo',
];

export default function HymnEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [hymn, setHymn] = useState(null);
  const [title, setTitle] = useState('');
  const [blocks, setBlocks] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchHymn(id)
      .then((h) => {
        setHymn(h);
        setTitle(h.title);
        // Clone deep so we don't mutate fetched data
        setBlocks(
          h.blocks.map((b) => ({
            type: b.type,
            label: b.label,
            text: (b.lines || []).join('\n'),
          }))
        );
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const updateBlock = (idx, patch) => {
    setBlocks((bs) => bs.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const removeBlock = (idx) => {
    setBlocks((bs) => bs.filter((_, i) => i !== idx));
  };

  const moveBlock = (idx, delta) => {
    setBlocks((bs) => {
      const j = idx + delta;
      if (j < 0 || j >= bs.length) return bs;
      const copy = [...bs];
      [copy[idx], copy[j]] = [copy[j], copy[idx]];
      return copy;
    });
  };

  const addBlock = (type) => {
    setBlocks((bs) => {
      if (type === 'stanza') {
        const stanzaCount = bs.filter((b) => b.type === 'stanza').length;
        return [...bs, { type: 'stanza', label: String(stanzaCount + 1), text: '' }];
      }
      return [...bs, { type: 'chorus', label: 'Coro', text: '' }];
    });
  };

  const onSave = async () => {
    if (!title.trim()) {
      setError('El título no puede estar vacío');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        blocks: blocks.map((b) => ({
          type: b.type,
          label: b.label.trim() || (b.type === 'chorus' ? 'Coro' : '1'),
          lines: b.text.split('\n').map((l) => l.trim()).filter((l) => l.length > 0),
        })),
      };
      await updateHymn(id, payload);
      navigate(`/dashboard/himnario`);
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" data-testid="editor-loading">
        <p className="text-neutral-500">Cargando editor...</p>
      </div>
    );
  }
  if (!hymn) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-red-600">{error || 'Himno no encontrado'}</p>
        <Link to="/" className="text-black underline">
          Volver al índice
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-32" data-testid="hymn-editor-page">
      <header className="sticky top-0 z-30 bg-[#FAFAFA]/90 backdrop-blur-md border-b border-[#E5E5E5]">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
          <Link
            to={`/dashboard/himnario`}
            className="flex items-center gap-2 text-neutral-600 hover:text-black"
            data-testid="editor-cancel-button"
          >
            <X className="h-5 w-5" />
            <span className="text-sm font-medium hidden sm:inline">Cancelar</span>
          </Link>
          <div className="text-center flex-1 min-w-0">
            <p className="text-[10px] tracking-[0.25em] uppercase text-neutral-500">
              Editor · {hymn.id}
            </p>
            <h1 className="font-serif-display text-lg font-semibold truncate">
              Editando himno
            </h1>
          </div>
          <button
            onClick={onSave}
            disabled={saving}
            data-testid="editor-save-button"
            className="flex items-center gap-2 px-4 py-2.5 bg-black text-white rounded-full font-medium text-sm hover:bg-neutral-800 active:scale-[0.97] transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span className="hidden sm:inline">{saving ? 'Guardando...' : 'Guardar'}</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 pt-8">
        {/* Title editor */}
        <section className="mb-8">
          <label className="block text-[10px] tracking-[0.3em] uppercase font-semibold text-neutral-500 mb-2">
            Título del himno · {hymn.id}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            data-testid="editor-title-input"
            className="w-full px-4 py-3 text-2xl font-serif-display font-semibold rounded-xl border border-[#E5E5E5] bg-white focus:outline-none focus:ring-2 focus:ring-black"
          />
          <p className="text-xs text-neutral-500 mt-2">
            Sección {hymn.section}. {hymn.section_name}
          </p>
        </section>

        {/* Blocks editor */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[10px] tracking-[0.3em] uppercase font-semibold text-neutral-500">
              Estrofas y Coros
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => addBlock('stanza')}
                data-testid="add-stanza-button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E5E5E5] hover:border-black text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                Estrofa
              </button>
              <button
                onClick={() => addBlock('chorus')}
                data-testid="add-chorus-button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black text-white text-xs font-medium hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Coro
              </button>
            </div>
          </div>

          {blocks.length === 0 && (
            <div className="rounded-2xl bg-white border border-dashed border-[#E5E5E5] p-10 text-center text-neutral-500 text-sm">
              No hay estrofas ni coros. Usa los botones de arriba para agregar.
            </div>
          )}

          {blocks.map((b, idx) => (
            <BlockEditor
              key={idx}
              block={b}
              index={idx}
              isFirst={idx === 0}
              isLast={idx === blocks.length - 1}
              onChange={(patch) => updateBlock(idx, patch)}
              onRemove={() => removeBlock(idx)}
              onMoveUp={() => moveBlock(idx, -1)}
              onMoveDown={() => moveBlock(idx, +1)}
            />
          ))}
        </section>

        {error && (
          <p
            className="mt-6 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl p-3"
            data-testid="editor-error"
          >
            {error}
          </p>
        )}

        <p className="mt-12 text-center text-[10px] tracking-[0.25em] uppercase text-neutral-400">
          {CHURCH_NAME}
        </p>
      </main>
    </div>
  );
}

function BlockEditor({ block, index, isFirst, isLast, onChange, onRemove, onMoveUp, onMoveDown }) {
  const isChorus = block.type === 'chorus';
  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 ${
        isChorus ? 'bg-black/[0.03] border-black/20' : 'bg-white border-[#E5E5E5]'
      }`}
      data-testid={`block-editor-${index}`}
    >
      <div className="flex items-center gap-2 mb-3">
        {/* Type chip */}
        <span
          className={`text-[10px] tracking-[0.25em] uppercase font-bold px-2 py-1 rounded-full ${
            isChorus ? 'bg-black text-white' : 'bg-neutral-200 text-neutral-700'
          }`}
        >
          {isChorus ? 'Coro' : 'Estrofa'}
        </span>

        {/* Label - text input for stanza number, dropdown for chorus */}
        {isChorus ? (
          <select
            value={block.label}
            onChange={(e) => onChange({ label: e.target.value })}
            data-testid={`block-label-select-${index}`}
            className="text-xs font-medium px-2 py-1 rounded-md border border-[#E5E5E5] bg-white focus:outline-none focus:ring-2 focus:ring-black"
          >
            {CHORUS_LABEL_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            {!CHORUS_LABEL_OPTIONS.includes(block.label) && (
              <option value={block.label}>{block.label}</option>
            )}
          </select>
        ) : (
          <input
            type="text"
            value={block.label}
            onChange={(e) => onChange({ label: e.target.value })}
            data-testid={`block-label-input-${index}`}
            placeholder="N°"
            className="w-16 text-xs font-medium px-2 py-1 rounded-md border border-[#E5E5E5] bg-white focus:outline-none focus:ring-2 focus:ring-black"
          />
        )}

        <div className="flex-1" />

        {/* Move + delete buttons */}
        <button
          onClick={onMoveUp}
          disabled={isFirst}
          data-testid={`block-move-up-${index}`}
          className="p-1.5 rounded-md hover:bg-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Mover arriba"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
        <button
          onClick={onMoveDown}
          disabled={isLast}
          data-testid={`block-move-down-${index}`}
          className="p-1.5 rounded-md hover:bg-neutral-100 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Mover abajo"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
        <button
          onClick={onRemove}
          data-testid={`block-remove-${index}`}
          className="p-1.5 rounded-md hover:bg-red-50 text-red-500"
          title="Eliminar"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <textarea
        value={block.text}
        onChange={(e) => onChange({ text: e.target.value })}
        data-testid={`block-text-${index}`}
        rows={Math.max(4, block.text.split('\n').length + 1)}
        placeholder="Escribe el texto, una línea por verso..."
        className={`w-full px-3 py-2.5 text-base rounded-lg border border-[#E5E5E5] bg-white focus:outline-none focus:ring-2 focus:ring-black resize-y leading-relaxed ${
          isChorus ? 'italic' : ''
        }`}
      />
    </div>
  );
}
