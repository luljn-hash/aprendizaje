import React, { useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { DEFAULT_AREAS, ITEM_TYPES, type ItemType } from '../types';
import { inferItemTypeForArea } from '../utils/categories';
import { buildSafeHref } from '../utils/mediaLibrary';

interface QuickAddModalProps {
  existingAreas: string[];
  initialArea?: string;
  initialSubcategory?: string;
  suggestedSubcategories?: string[];
  activeCount?: number;
  activeLimit?: number;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    area: string;
    subcategory?: string;
    type: ItemType;
    destination: 'sala_espera' | 'pausado' | 'activo';
    link?: string;
    notes?: string;
  }) => void;
}

export function QuickAddModal({
  existingAreas,
  initialArea,
  initialSubcategory,
  suggestedSubcategories = [],
  activeCount = 0,
  activeLimit = 5,
  onClose,
  onSave,
}: QuickAddModalProps) {
  const allAreas = Array.from(
    new Set([...(existingAreas.length > 0 ? existingAreas : DEFAULT_AREAS), initialArea || ''].filter(Boolean)),
  );
  const startArea = initialArea && allAreas.includes(initialArea) ? initialArea : allAreas[0];
  const startSub = (initialSubcategory || '').trim();
  const hasAutoCategory = Boolean(initialArea);

  const [title, setTitle] = useState('');
  const [area, setArea] = useState(startArea);
  const [subcategory, setSubcategory] = useState(startSub);
  const [type, setType] = useState<ItemType>(() =>
    hasAutoCategory ? inferItemTypeForArea(startArea, startSub) : 'libro',
  );
  const [destination, setDestination] = useState<'sala_espera' | 'pausado' | 'activo'>('sala_espera');
  const [link, setLink] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const safeHref = buildSafeHref(link);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) {
      setError('Escribe un título breve para guardarlo.');
      return;
    }
    onSave({
      title: cleaned,
      area,
      subcategory: subcategory.trim() || undefined,
      type,
      destination,
      link: link.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-settle max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#E4E7EC] bg-white p-6 text-[#181B22] shadow-2xl sm:rounded-3xl dark:border-[#252A35] dark:bg-[#161920] dark:text-[#F1F3F5]">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 id="quick-add-title" className="font-display text-2xl font-medium tracking-tight">
              Guardar sin prisa
            </h2>
            <p className="mt-1 text-sm text-[#5A6270] dark:text-[#9CA3AF]">
              {hasAutoCategory ? (
                <>
                  Categoría abierta:{' '}
                  <span className="font-medium text-[#1F7A6C] dark:text-[#4FB3A2]">
                    {area}
                    {subcategory.trim() ? ` · ${subcategory.trim()}` : ''}
                  </span>
                  .{' '}
                </>
              ) : null}
              {destination === 'sala_espera'
                ? 'Esperará 7 días antes de activarse.'
                : destination === 'activo'
                  ? activeCount >= activeLimit
                    ? `Entrará directo a activos (llevas ${activeCount}/${activeLimit}).`
                    : 'Entrará directo a tus cosas activas.'
                  : 'Entrará pausado en tu estantería.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar captura rápida"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5A6270] transition-colors hover:bg-black/5 hover:text-[#181B22] dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="quick-title" className="mb-1.5 block text-sm font-medium">
              Título
            </label>
            <input
              id="quick-title"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ej. Poema de Pessoa, libro nuevo..."
              className="min-h-[48px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-4 text-base outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
            {error && <p className="mt-1.5 text-sm text-[#B04444] dark:text-[#E08686]">{error}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="quick-area" className="mb-1.5 block text-sm font-medium">
                Área
              </label>
              <select
                id="quick-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              >
                {allAreas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quick-type" className="mb-1.5 block text-sm font-medium">
                Tipo
              </label>
              <select
                id="quick-type"
                value={type}
                onChange={(e) => setType(e.target.value as ItemType)}
                className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3 text-sm outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
              >
                {ITEM_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="quick-subcat" className="mb-1.5 block text-sm font-medium">
              Subcategoría{' '}
              <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">(opcional)</span>
            </label>
            <input
              id="quick-subcat"
              type="text"
              list="quick-subcat-suggestions"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              placeholder="Ej. Poemas, Clases, Contemporáneo..."
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
            {suggestedSubcategories.length > 0 && (
              <datalist id="quick-subcat-suggestions">
                {suggestedSubcategories.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="quick-link" className="text-sm font-medium">
                Enlace{' '}
                <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">(opcional)</span>
              </label>
              {safeHref && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1F7A6C] hover:underline dark:text-[#4FB3A2]"
                >
                  Abrir
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              id="quick-link"
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://... (video, clase, PDF, artículo)"
              className="min-h-[44px] w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] px-3.5 text-sm outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          <div>
            <label htmlFor="quick-notes" className="mb-1.5 block text-sm font-medium">
              Notas{' '}
              <span className="font-normal text-[#5A6270] dark:text-[#9CA3AF]">(opcional)</span>
            </label>
            <textarea
              id="quick-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Alguna idea rápida, recordatorio o contexto..."
              className="w-full rounded-xl border border-[#D4D9E1] bg-[#F6F7F8] p-3 text-sm leading-relaxed outline-none transition-colors focus:border-[#1F7A6C] dark:border-[#2D3340] dark:bg-[#0F1115] dark:focus:border-[#4FB3A2]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-sm">
            <button
              type="button"
              onClick={() => setDestination('activo')}
              aria-pressed={destination === 'activo'}
              className={`min-h-[40px] rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                destination === 'activo'
                  ? 'border-[#1F7A6C] bg-[#1F7A6C]/10 text-[#1F7A6C] dark:border-[#4FB3A2] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                  : 'border-[#E4E7EC] text-[#5A6270] hover:bg-black/5 dark:border-[#252A35] dark:text-[#9CA3AF] dark:hover:bg-white/5'
              }`}
            >
              Activo
            </button>
            <button
              type="button"
              onClick={() => setDestination('sala_espera')}
              aria-pressed={destination === 'sala_espera'}
              className={`min-h-[40px] rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                destination === 'sala_espera'
                  ? 'border-[#1F7A6C] bg-[#1F7A6C]/10 text-[#1F7A6C] dark:border-[#4FB3A2] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                  : 'border-[#E4E7EC] text-[#5A6270] hover:bg-black/5 dark:border-[#252A35] dark:text-[#9CA3AF] dark:hover:bg-white/5'
              }`}
            >
              Espera (7d)
            </button>
            <button
              type="button"
              onClick={() => setDestination('pausado')}
              aria-pressed={destination === 'pausado'}
              className={`min-h-[40px] rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                destination === 'pausado'
                  ? 'border-[#1F7A6C] bg-[#1F7A6C]/10 text-[#1F7A6C] dark:border-[#4FB3A2] dark:bg-[#4FB3A2]/15 dark:text-[#4FB3A2]'
                  : 'border-[#E4E7EC] text-[#5A6270] hover:bg-black/5 dark:border-[#252A35] dark:text-[#9CA3AF] dark:hover:bg-white/5'
              }`}
            >
              Estantería
            </button>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-[#D4D9E1] px-4 text-sm font-medium text-[#3C4350] transition-colors hover:bg-black/5 dark:border-[#2D3340] dark:text-[#C8CFD8] dark:hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-xl bg-[#1F7A6C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#196358] dark:bg-[#4FB3A2] dark:text-[#0C1214] dark:hover:bg-[#5FC4B3]"
            >
              Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
